import React, { useRef, useState } from 'react';
import { LogOut, RotateCcw, Settings } from 'lucide-react';
import { Brand } from './SiteHeader';

export default function AccountSettings({ appearance, onAppearanceChange, onLogOut, onReset, resetting, trading }) {
  const settings = useRef(null);
  const trigger = useRef(null);
  const confirmation = useRef(null);
  const [resetError, setResetError] = useState('');

  const confirmReset = async (event) => {
    event.preventDefault();
    setResetError('');
    try {
      await onReset();
      confirmation.current.close();
    } catch (error) {
      setResetError(error.response?.data?.message || 'Couldn’t reset the paper portfolio. Please try again.');
    }
  };

  return (
    <header className="og-frame og-account-tools" aria-label="Account controls">
      <Brand to="/dashboard" />
      <details ref={settings} className="og-settings"
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
        onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false;
            trigger.current.focus();
          }
        }}>
        <summary ref={trigger} className="og-control" aria-label="Settings" title="Settings">
          <Settings size={20} aria-hidden="true" />
        </summary>
        <div className="og-settings-panel">
          <label>Appearance
            <select value={appearance} onChange={event => onAppearanceChange(event.target.value)}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <button className="og-control" type="button" disabled={trading || resetting}
            onClick={() => { setResetError(''); confirmation.current.showModal(); settings.current.open = false; }}>
            <RotateCcw size={17} aria-hidden="true" /> Reset paper portfolio
          </button>
        </div>
      </details>
      <button className="og-control" type="button" title="Log out" aria-label="Log out" onClick={onLogOut}>
        <LogOut size={20} aria-hidden="true" />
      </button>
      <dialog ref={confirmation} className="og-reset-dialog" aria-labelledby="og-reset-title" aria-describedby="og-reset-description"
        onClose={() => trigger.current.focus()} onCancel={event => { if (resetting) event.preventDefault(); }}>
        <form onSubmit={confirmReset}>
          <h2 id="og-reset-title">Reset paper portfolio?</h2>
          <p id="og-reset-description">Your balance will return to its starting amount. This permanently clears your paper holdings and trade history.</p>
          {resetError && <p className="og-down" role="alert">{resetError}</p>}
          <div className="og-reset-actions">
            <button className="og-control" type="button" disabled={resetting} onClick={() => confirmation.current.close()}>Cancel</button>
            <button className="og-button og-button--gold" type="submit" disabled={resetting}>
              {resetting ? 'Resetting…' : 'Reset portfolio'}
            </button>
          </div>
        </form>
      </dialog>
    </header>
  );
}
