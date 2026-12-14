import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SiteHeader, { Brand } from './SiteHeader';
import HeroWalkthrough from './HeroWalkthrough';
import AnimatedGreeting from '../utils/AnimatedGreeting';
import '../styles/LandingPage.css';

export default function LandingPage() {
  return (
    <div className="landing-page">
      <SiteHeader />
      <main>
        <section className="og-hero" aria-labelledby="hero-title">
          <div className="og-frame og-hero-content">
            <AnimatedGreeting>
              <p>Build a portfolio and practice trading with simulated money.</p>
              <div className="og-hero-actions">
                <Link to="/demo" className="og-button og-button--gold">
                  Try the demo
                </Link>
              </div>
            </AnimatedGreeting>
          </div>
        </section>

        <HeroWalkthrough />

        <section className="og-field-guide" id="how-it-works" aria-labelledby="guide-title">
          <div className="og-frame og-guide-grid">
            <div>
              <h2 id="guide-title">A place to practice.</h2>
              <p>Start with an idea. See what happens when you put it into a portfolio.</p>
              <Link to="/demo" className="og-text-link">Open the demo <ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
            <dl>
              <div><dt>Look up a stock</dt><dd>Find a company by name or ticker and pull up its price chart.</dd></div>
              <div><dt>Place a paper trade</dt><dd>Buy or sell shares using virtual cash in your portfolio.</dd></div>
              <div><dt>Review your decisions</dt><dd>Follow your balance, holdings, and transaction history as you go.</dd></div>
            </dl>
          </div>
        </section>

      </main>
      <footer className="og-site-footer"><div className="og-frame"><Brand wordmarkOnly /><small>© OroGenie</small></div></footer>
    </div>
  );
}
