import React, { useState, useEffect } from 'react';
import { User, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { loginUser } from '../services/api';

export default function Login({ onSwitchToRegister, onLoginSuccess, registerSuccessMessage }) {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState(registerSuccessMessage);

  // Auto-dismiss registration success message after 2 seconds
  useEffect(() => {
    if (registerSuccessMessage) {
      setSuccessBanner(registerSuccessMessage);
      const timer = setTimeout(() => {
        setSuccessBanner('');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [registerSuccessMessage]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await loginUser(formData);
      // Save tokens & user profile to localStorage
      if (response.tokens) {
        localStorage.setItem('access_token', response.tokens.access);
        localStorage.setItem('refresh_token', response.tokens.refresh);
      }
      if (response.user) {
        localStorage.setItem('user', JSON.stringify(response.user));
      }
      // Redirect to main workspace (Dashboard)
      onLoginSuccess(response.user);
    } catch (err) {
      setError(err.message || 'Invalid username or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="brand-header">
          <div className="brand-icon-box">
            <Sparkles size={28} color="#ffffff" />
          </div>
          <h1 className="brand-title">Welcome Back</h1>
          <p className="brand-subtitle">Enter your credentials to access your RAG workspace</p>
        </div>

        {successBanner && (
          <div className="alert-banner alert-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{successBanner}</span>
          </div>
        )}

        {error && (
          <div className="alert-banner alert-error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="username">Username</label>
            <div className="input-container">
              <input
                id="username"
                name="username"
                type="text"
                className="form-input"
                placeholder="Enter your username"
                value={formData.username}
                onChange={handleChange}
                required
                autoComplete="username"
              />
              <User className="input-icon" size={18} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div className="input-container">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
                autoComplete="current-password"
              />
              <Lock className="input-icon" size={18} />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner"></span>
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="auth-footer">
          <span>Don't have an account?</span>
          <button type="button" className="auth-switch-btn" onClick={onSwitchToRegister}>
            Register now
          </button>
        </div>
      </div>
    </div>
  );
}
