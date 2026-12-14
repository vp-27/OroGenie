import React, { memo, useEffect, useRef, useState } from 'react';

const embedBase = 'https://s3.tradingview.com/external-embedding/';

function TradingViewWidget({ symbol, darkMode, chartType }) {
  const host = useRef(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    if (!symbol) return undefined;
    setStatus('loading');

    const container = host.current;
    const mount = document.createElement('div');
    mount.className = 'tradingview-widget-container';
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    const script = document.createElement('script');
    script.async = true;

    const theme = darkMode ? 'dark' : 'light';
    const grid = darkMode ? 'rgba(255, 255, 255, 0.09)' : 'rgba(0, 0, 0, 0.08)';
    const palette = getComputedStyle(container);

    if (chartType === 'simple') {
      script.src = `${embedBase}embed-widget-symbol-overview.js`;
      script.textContent = JSON.stringify({
        symbols: [[symbol, `${symbol}|1D`]],
        colorTheme: theme,
        isTransparent: true,
        backgroundColor: 'rgba(0, 0, 0, 0)',
        gridLineColor: grid,
        fontColor: darkMode ? '#bebec3' : '#55555e',
        widgetFontColor: darkMode ? '#f2f2f2' : '#1b1b1f',
        width: '100%',
        height: '100%',
        autosize: true,
        locale: 'en',
        showVolume: true,
        scalePosition: 'right',
        chartType: 'area',
        lineWidth: 2,
        upColor: palette.getPropertyValue('--og-positive').trim(),
        downColor: palette.getPropertyValue('--og-negative').trim(),
        dateRanges: ['1d|1', '1m|30', '3m|60', '12m|1D', '60m|1W', 'all|1M'],
      });
    } else {
      const panelColor = palette.getPropertyValue('--og-surface').trim();
      script.src = `${embedBase}embed-widget-advanced-chart.js`;
      script.textContent = JSON.stringify({
        symbol,
        theme,
        backgroundColor: panelColor,
        gridColor: grid,
        autosize: true,
        interval: 'D',
        timezone: 'Etc/UTC',
        style: '1',
        locale: 'en',
        allow_symbol_change: true,
        calendar: false,
        support_host: 'https://www.tradingview.com',
      });
    }

    const timeout = setTimeout(() => setStatus('error'), 12000);
    const onFrameLoad = (event) => {
      if (event.target.tagName !== 'IFRAME') return;
      clearTimeout(timeout);
      setStatus('ready');
    };
    mount.addEventListener('load', onFrameLoad, true);
    script.onerror = () => {
      clearTimeout(timeout);
      setStatus('error');
    };
    mount.appendChild(widget);
    container.appendChild(mount);
    mount.appendChild(script);

    return () => {
      clearTimeout(timeout);
      mount.removeEventListener('load', onFrameLoad, true);
      script.onerror = null;
      mount.remove();
    };
  }, [symbol, darkMode, chartType]);

  if (!symbol) return <p className="og-empty og-empty--chart">Search for a stock to view its chart.</p>;

  return (
    <div className="og-tradingview">
      <div className="og-tradingview-mount" ref={host} />
      {status !== 'ready' && (
        <div className="og-tradingview-status" role="status">
          {status === 'loading' ? <span className="chart-loading-spinner" aria-label="Loading chart" /> : <span>TradingView couldn’t load the chart.</span>}
        </div>
      )}
      <a className="og-tradingview-credit" href="https://www.tradingview.com/" rel="noopener noreferrer" target="_blank">
        Track all markets on TradingView
      </a>
    </div>
  );
}

export default memo(TradingViewWidget);
