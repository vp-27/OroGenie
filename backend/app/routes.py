from flask import Blueprint, request, jsonify
from app.services.auth_service import register_user, login_user
from app.utils.validators import is_valid_email, is_valid_password
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import User, Transaction, UserHolding, db
import jwt
from app.scraper.stock_scraper import StockScraper
import requests
import json
import os
import re
import math

from sqlalchemy import func, text

import logging


from datetime import datetime, time #, timedelta
import pytz

from flask_jwt_extended import decode_token

bp = Blueprint('routes', __name__)

# Instantiate the StockScraper with a list of stock tickers
stock_scraper = StockScraper(stock_tickers=['MSFT', 'TSLA', 'NVDA'])

@bp.route('/register', methods=['POST'])
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(message="A JSON object is required"), 400

    email = data.get('email')
    password = data.get('password')
    first_name = data.get('first_name')
    last_name = data.get('last_name')
    portfolio_value = data.get('portfolio_value')

    try:
        portfolio_value = float(portfolio_value)
    except (TypeError, ValueError):
        return jsonify(message="Starting paper balance must be a number"), 400
    if not math.isfinite(portfolio_value) or portfolio_value < 0:
        return jsonify(message="Starting paper balance must be nonnegative"), 400

    if not is_valid_email(email):
        return jsonify(message="Invalid email address"), 400
    if not is_valid_password(password):
        return jsonify(message="Password does not meet requirements"), 400
    if not all(isinstance(name, str) and name.strip() for name in (first_name, last_name)):
        return jsonify(message="First and last names are required"), 400

    try:
        user = register_user(email, password, first_name, last_name, portfolio_value)
        return jsonify(message="User registered successfully", user=user), 201
    except ValueError:
        return jsonify(message="User already exists"), 409
    except Exception:
        return jsonify(message="Registration failed"), 500

@bp.route('/login', methods=['POST'])
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(message="A JSON object is required"), 400
    email = data.get('email')
    password = data.get('password')

    if not is_valid_email(email):
        return jsonify(message="Invalid email address"), 400
    if not isinstance(password, str) or not password:
        return jsonify(message="A password is required"), 400

    try:
        token = login_user(email, password)
        return jsonify(message="Login successful", token=token), 200
    except ValueError:
        return jsonify(message="Invalid credentials"), 401
    except Exception:
        return jsonify(message="Login failed"), 500

@bp.route('/user-data', methods=['GET'])
@jwt_required()
def user_data():
    email = get_jwt_identity()
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify(message="User not found"), 404

    return jsonify(
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        portfolio_value=user.portfolio_value
    ), 200

@bp.route('/get-stock-price', methods=['POST'])
def get_stock_price_route():
    data = request.get_json(silent=True) or {}
    ticker = data.get('ticker') if isinstance(data, dict) else None
    if not isinstance(ticker, str) or not ticker.strip():
        return jsonify({"error": "A ticker is required"}), 400
    ticker = ticker.strip().upper()

    quote = stock_scraper.get_stock_quote(ticker)
    if quote:
        return jsonify({"ticker": ticker, "price": quote["price"], "previous_close": quote.get("previous_close")})
    else:
        return jsonify({"error": "Could not fetch stock price"}), 500
    

def get_rank_type():
    utc = pytz.utc
    current_time = datetime.now(utc).time()

    pre_market_end = time(13, 30)  # 09:30 AM ET in UTC
    market_close = time(20, 0)     # 04:00 PM ET in UTC

    if current_time < pre_market_end:
        return "preMarket"
    elif current_time > market_close:
        return "afterMarket"
    else:
        return "1d"

@bp.route('/top-gainers', methods=['GET'])
def get_top_gainers():
    rank_type = get_rank_type()
    print("Rank type:", rank_type)
    
    response = requests.get(f"https://quotes-gw.webullfintech.com/api/wlas/ranking/topGainers?regionId=6&rankType={rank_type}&pageIndex=1&pageSize=50")
    if response.status_code == 200:
        return jsonify(response.json())
    else:
        return jsonify({"error": "Failed to fetch top gainers"}), 500

@bp.route('/top-losers', methods=['GET'])
def get_top_losers():
    rank_type = get_rank_type()
    print("Rank type:", rank_type)
    
    response = requests.get(f"https://quotes-gw.webullfintech.com/api/wlas/ranking/dropGainers?regionId=6&rankType={rank_type}&pageIndex=1&pageSize=50")
    if response.status_code == 200:
        return jsonify(response.json())
    else:
        return jsonify({"error": "Failed to fetch top losers"}), 500
    
@bp.route('/fetch-tickers', methods=['GET'])
def fetch_tickers():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    file_path = os.path.join(base_dir, 'utils', 'company_tickers.json')
    try:
        with open(file_path, 'r') as file:
            data = json.load(file)
        return jsonify(data)
    except Exception as e:
        print(f'Error reading file: {e}')
        return jsonify({'error': 'Failed to fetch data'}), 500
    
def recorded_paper_trades(user_id):
    transactions = Transaction.query.filter_by(user_id=user_id).order_by(Transaction.timestamp, Transaction.id)
    return [
        (trade, trade.quantity if trade.transaction_type == 'buy' else -trade.quantity, float(trade.price))
        for trade in transactions
    ]


def starting_paper_balance(user, trades):
    return round(user.uninvested_cash + math.fsum(quantity * price for _, quantity, price in trades), 2)


@bp.route('/portfolio-value-history', methods=['GET'])
@jwt_required()
def get_portfolio_value_history():
    email = get_jwt_identity()
    current_user = User.query.filter_by(email=email).first()

    if current_user is None:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    trades = recorded_paper_trades(current_user.id)
    # Recover the opening cash balance, then mark each holding at its last recorded execution price.
    cash = starting_paper_balance(current_user, trades)
    portfolio_history = [{'timestamp': current_user.created_at, 'value': cash}]
    positions = {}
    holdings_value = 0.0
    for trade, quantity, price in trades:
        previous_quantity, previous_price = positions.get(trade.symbol, (0, price))
        current_quantity = previous_quantity + quantity
        positions[trade.symbol] = (current_quantity, price)
        cash -= quantity * price
        holdings_value += current_quantity * price - previous_quantity * previous_price
        portfolio_history.append({'timestamp': trade.timestamp, 'value': round(cash + holdings_value, 2)})

    return jsonify({'success': True, 'portfolio_history': portfolio_history})


def portfolio_snapshot(user, execution_prices=None):
    positions = []
    execution_prices = execution_prices or {}
    for holding in UserHolding.query.filter_by(user_id=user.id):
        purchase_price = float(holding.purchase_price)
        quote = execution_prices.get(holding.symbol) or stock_scraper.get_stock_price(holding.symbol)
        price = float(quote) if quote is not None else None
        estimated = price is None or not math.isfinite(price) or price <= 0
        positions.append({
            'symbol': holding.symbol,
            'quantity': holding.quantity,
            'purchase_price': purchase_price,
            'current_price': purchase_price if estimated else price,
            'quote_is_estimated': estimated,
        })

    holdings_value = math.fsum(item['quantity'] * item['current_price'] for item in positions)
    return {
        'portfolio': positions,
        'portfolio_value': user.uninvested_cash + holdings_value,
        'holdings_value': holdings_value,
        'uninvested_cash': user.uninvested_cash,
        'invested_cash': user.invested_cash,
    }


def paper_account_for_update(email):
    if db.engine.dialect.name == 'sqlite':
        db.session.execute(text('BEGIN IMMEDIATE'))
    return User.query.filter_by(email=email).with_for_update().first()


@bp.route('/update-portfolio-value', methods=['GET'])
@jwt_required()
def update_portfolio_value():
    email = get_jwt_identity()
    current_user = paper_account_for_update(email)

    if current_user is None:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    snapshot = portfolio_snapshot(current_user)
    current_user.portfolio_value = snapshot['portfolio_value']
    db.session.commit()

    return jsonify({'success': True, 'portfolio_value': current_user.portfolio_value})

@bp.route('/execute-trade', methods=['POST'])
@jwt_required()
def execute_trade():
    email = get_jwt_identity()
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'success': False, 'message': 'A JSON object is required'}), 400

    symbol = data.get('symbol')
    shares_raw = data.get('shares')
    trade_type = data.get('tradeType')
    order_type = data.get('orderType')
    limit_price = data.get('limitPrice')

    if not isinstance(symbol, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.-]{0,14}', symbol):
        return jsonify({'success': False, 'message': 'Invalid stock symbol'}), 400
    symbol = symbol.upper()

    # Reject negative, zero, fractional, and boolean quantities before modifying balances.
    if isinstance(shares_raw, bool) or not re.fullmatch(r'[0-9]+', str(shares_raw)):
        return jsonify({'success': False, 'message': 'Shares must be a positive whole number'}), 400
    if len(str(shares_raw)) > 10:
        return jsonify({'success': False, 'message': 'Share quantity is too large'}), 400
    shares = int(shares_raw)
    if shares <= 0:
        return jsonify({'success': False, 'message': 'Shares must be greater than zero'}), 400

    if trade_type not in ('buy', 'sell'):
        return jsonify({'success': False, 'message': 'Invalid trade type'}), 400
    if order_type not in ('market', 'limit'):
        return jsonify({'success': False, 'message': 'Invalid order type'}), 400
    if order_type == 'limit':
        try:
            limit_price = float(limit_price)
        except (TypeError, ValueError):
            return jsonify({'success': False, 'message': 'A valid limit price is required'}), 400
        if not math.isfinite(limit_price) or limit_price <= 0:
            return jsonify({'success': False, 'message': 'Limit price must be positive'}), 400

    current_price = stock_scraper.get_stock_price(symbol)
    if current_price is None:
        return jsonify({'success': False, 'message': 'Failed to fetch current stock price'}), 500

    try:
        current_price = float(current_price)
    except (TypeError, ValueError):
        return jsonify({'success': False, 'message': 'Invalid market price'}), 502
    if not math.isfinite(current_price) or current_price <= 0:
        return jsonify({'success': False, 'message': 'Invalid market price'}), 502

    if order_type == 'limit' and limit_price is not None:
        limit_price = float(limit_price)
        if (trade_type == 'buy' and limit_price < current_price) or (trade_type == 'sell' and limit_price > current_price):
            return jsonify({'success': False, 'message': 'Limit order not executed due to price conditions'}), 400

    current_user = paper_account_for_update(email)
    if current_user is None:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    total_trade_value = shares * current_price
    
    if trade_type == 'buy':
        if current_user.uninvested_cash >= total_trade_value:
            current_user.uninvested_cash -= total_trade_value
            current_user.invested_cash += total_trade_value
            holding = UserHolding.query.filter_by(user_id=current_user.id, symbol=symbol).first()
            if holding:
                holding.quantity += shares
                holding.purchase_price = ((holding.quantity - shares) * float(holding.purchase_price) + total_trade_value) / holding.quantity
            else:
                new_holding = UserHolding(user_id=current_user.id, symbol=symbol, quantity=shares, purchase_price=current_price)
                db.session.add(new_holding)
        else:
            return jsonify({'success': False, 'message': 'Insufficient funds'}), 400
    elif trade_type == 'sell':
        holding = UserHolding.query.filter_by(user_id=current_user.id, symbol=symbol).first()
        if holding and holding.quantity >= shares:
            current_user.uninvested_cash += total_trade_value
            invested_cash_to_deduct = holding.purchase_price * shares  # Deduct the exact amount that was invested in these shares
            current_user.invested_cash -= float(invested_cash_to_deduct)
            holding.quantity -= shares
            if holding.quantity == 0:
                db.session.delete(holding)
        else:
            return jsonify({'success': False, 'message': 'Insufficient shares'}), 400

    new_transaction = Transaction(
        user_id=current_user.id,
        transaction_type=trade_type,
        symbol=symbol,
        quantity=shares,
        price=current_price
    )
    db.session.add(new_transaction)

    try:
        snapshot = portfolio_snapshot(current_user, {symbol: current_price})
        current_user.portfolio_value = snapshot['portfolio_value']
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Error during commit: {str(e)}")
        return jsonify({'success': False, 'message': 'Database error occurred'}), 500

    return jsonify(success=True, **snapshot)


@bp.route('/reset-paper-portfolio', methods=['POST'])
@jwt_required()
def reset_paper_portfolio():
    user = paper_account_for_update(get_jwt_identity())
    if user is None:
        return jsonify(success=False, message='User not found'), 404

    try:
        starting_balance = starting_paper_balance(user, recorded_paper_trades(user.id))
        Transaction.query.filter_by(user_id=user.id).delete(synchronize_session=False)
        UserHolding.query.filter_by(user_id=user.id).delete(synchronize_session=False)
        user.uninvested_cash = starting_balance
        user.invested_cash = 0
        user.portfolio_value = starting_balance
        snapshot = portfolio_snapshot(user)
        history = [{'timestamp': user.created_at, 'value': starting_balance}]
        db.session.commit()
    except Exception:
        db.session.rollback()
        logging.exception('Could not reset the paper portfolio')
        return jsonify(success=False, message='The paper portfolio could not be reset.'), 500

    return jsonify(success=True, portfolio_history=history, **snapshot)


@bp.route('/user-portfolio', methods=['GET'])
@jwt_required()
def get_user_portfolio():
    email = get_jwt_identity()
    current_user = User.query.filter_by(email=email).first()

    if current_user is None:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    return jsonify(success=True, **portfolio_snapshot(current_user))

@bp.route('/user-transactions', methods=['GET'])
@jwt_required()
def get_user_transactions():
    email = get_jwt_identity()
    current_user = User.query.filter_by(email=email).first()

    if current_user is None:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    transactions = Transaction.query.filter_by(user_id=current_user.id).order_by(Transaction.timestamp.desc()).limit(20).all()
    
    transactions_data = [{
        'timestamp': t.timestamp,
        'transaction_type': t.transaction_type,
        'symbol': t.symbol,
        'quantity': t.quantity,
        'price': float(t.price)
    } for t in transactions]

    return jsonify({
        'success': True,
        'transactions': transactions_data
    })

OPENROUTER_API_KEY = os.getenv('OPENROUTER_API_KEY')
# YOUR_SITE_URL = os.environ.get('YOUR_SITE_URL')
# YOUR_APP_NAME = os.environ.get('YOUR_APP_NAME')

@bp.route('/ai-assistant', methods=['POST'])
@jwt_required()
def ai_assistant():
    data = request.get_json()
    user_input = data.get('input')

    if not user_input:
        return jsonify({'error': 'No input provided'}), 400

    if not OPENROUTER_API_KEY:
        return jsonify({'error': 'AI assistant is not configured'}), 503

    try:
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                # "HTTP-Referer": YOUR_SITE_URL,
                # "X-Title": YOUR_APP_NAME,
            },
            json={
                "model": "meta-llama/llama-3.1-8b-instruct:free",
                "messages": [
                    {"role": "user", "content": user_input}
                ]
            }
        )
        
        response.raise_for_status()
        ai_response = response.json()['choices'][0]['message']['content']
        return jsonify({'response': ai_response})

    except requests.RequestException as e:
        return jsonify({'error': str(e)}), 500
