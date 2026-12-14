import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import bullLogo from '../images/transparent-logo.png';

export function Brand({ wordmarkOnly = false, to = '/' }) {
  return (
    <Link to={to} className="og-brand" aria-label={to === '/dashboard' ? 'OroGenie dashboard' : 'OroGenie home'}>
      {!wordmarkOnly && <img src={bullLogo} width="28" height="30" alt="" />}
      <span>OroGenie</span>
    </Link>
  );
}

export default function SiteHeader() {
  return (
    <header className="og-site-header">
      <div className="og-frame og-site-nav">
        <Brand wordmarkOnly />
        <nav aria-label="Primary">
          <Link to="/demo">Demo</Link>
          <Link to="/login">Log in</Link>
          <Link className="og-button og-button--nav" to="/register">
            Sign up <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
