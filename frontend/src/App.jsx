import React, { useState, useEffect } from 'react';
import Register from './components/Register';
import Login from './components/Login';
import Dashboard from './components/Dashboard';

export default function App() {
  // Navigation states: 'register' | 'login' | 'dashboard'
  const [currentView, setCurrentView] = useState('register');
  const [user, setUser] = useState(null);
  const [registerSuccessMsg, setRegisterSuccessMsg] = useState('');

  // Check stored auth session on startup
  useEffect(() => {
    const storedToken = localStorage.getItem('access_token');
    const storedUserStr = localStorage.getItem('user');

    if (storedToken && storedUserStr) {
      try {
        const parsedUser = JSON.parse(storedUserStr);
        setUser(parsedUser);
        setCurrentView('dashboard');
      } catch (err) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
      }
    }
  }, []);

  // Flow Handler: User registers -> Redirect to Login
  const handleRegisterSuccess = (username) => {
    setRegisterSuccessMsg(`Account for '${username}' created successfully! Please sign in.`);
    setCurrentView('login');
  };

  // Flow Handler: User logins -> Redirect to Empty Screen (Dashboard)
  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setRegisterSuccessMsg('');
    setCurrentView('dashboard');
  };

  // Logout Handler
  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    setUser(null);
    setRegisterSuccessMsg('');
    setCurrentView('login');
  };

  // Redirect to login if the API layer detects an expired session
  useEffect(() => {
    const onAuthExpired = () => {
      setUser(null);
      setRegisterSuccessMsg('');
      setCurrentView('login');
    };
    window.addEventListener('auth:expired', onAuthExpired);
    return () => window.removeEventListener('auth:expired', onAuthExpired);
  }, []);

  return (
    <>
      <div className="bg-decorations">
        <div className="glow-orb-1"></div>
        <div className="glow-orb-2"></div>
      </div>

      {currentView === 'register' && (
        <Register
          onSwitchToLogin={() => {
            setRegisterSuccessMsg('');
            setCurrentView('login');
          }}
          onRegisterSuccess={handleRegisterSuccess}
        />
      )}

      {currentView === 'login' && (
        <Login
          onSwitchToRegister={() => {
            setRegisterSuccessMsg('');
            setCurrentView('register');
          }}
          onLoginSuccess={handleLoginSuccess}
          registerSuccessMessage={registerSuccessMsg}
        />
      )}

      {currentView === 'dashboard' && (
        <Dashboard user={user} onLogout={handleLogout} />
      )}
    </>
  );
}
