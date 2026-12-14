import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import Register from './components/Register';
import Login from './components/Login';
import LandingPage from './components/LandingPage';
import './App.css';

const Dashboard = lazy(() => import('./components/Dashboard'));
const Demo = lazy(() => import('./components/Demo'));
const appearanceKey = 'orogenie-appearance';
const darkModeQuery = '(prefers-color-scheme: dark)';

function App() {
  const [appearance, setAppearance] = useState(() => {
    const saved = localStorage.getItem(appearanceKey);
    return saved === 'dark' || saved === 'light' ? saved : 'system';
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(darkModeQuery).matches);
  const darkMode = appearance === 'system' ? systemDark : appearance === 'dark';

  useEffect(() => {
    const systemTheme = window.matchMedia(darkModeQuery);
    const followSystem = ({ matches }) => setSystemDark(matches);
    followSystem(systemTheme);
    systemTheme.addEventListener('change', followSystem);
    return () => systemTheme.removeEventListener('change', followSystem);
  }, []);

  const changeAppearance = (next) => {
    localStorage.setItem(appearanceKey, next);
    setAppearance(next);
  };

  return (
    <Router>
      <div className="App" data-theme={darkMode ? 'dark' : 'light'}>
        <Suspense fallback={<p role="status">Loading OroGenie…</p>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/demo" element={<Demo darkMode={darkMode} />} />
            <Route path="/dashboard" element={<DashboardEntry darkMode={darkMode} appearance={appearance} onAppearanceChange={changeAppearance} />} />
          </Routes>
        </Suspense>
      </div>
    </Router>
  );
}

function DashboardEntry(props) {
  return localStorage.getItem('token') ? <Dashboard {...props} /> : <Navigate to="/demo" replace />;
}

export default App;
