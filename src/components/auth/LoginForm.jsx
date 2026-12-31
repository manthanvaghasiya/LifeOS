import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Input, Button } from '../ui/ds';

const LoginForm = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({ email: '', password: '' });

  const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const isFormValid = isValidEmail(formData.email.trim()) && formData.password.length >= 6;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = formData.email.trim();
    if (!cleanEmail || !formData.password) {
      setError('Please enter your email and password.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setIsLoading(true);
    try {
      const { data } = await API.post('/auth/login', {
        email: cleanEmail,
        password: formData.password,
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      if (rememberMe) localStorage.setItem('rememberMe', 'true');
      window.dispatchEvent(new Event('authChange'));
      toast.success(`Welcome back, ${data.name}!`);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message
        || (!err.response
          ? 'Cannot reach server right now. Check internet or try again in a moment.'
          : 'Invalid credentials. Please try again.');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-[10px] bg-negative-soft text-negative text-[12.5px] font-medium"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Input
        label="Email Address"
        type="email"
        leftIcon={Mail}
        autoComplete="email"
        placeholder="you@example.com"
        value={formData.email}
        onChange={(e) => {
          setFormData({ ...formData, email: e.target.value });
          setError('');
        }}
      />

      <Input
        label="Password"
        type={showPassword ? 'text' : 'password'}
        leftIcon={Lock}
        autoComplete="current-password"
        placeholder="••••••••"
        value={formData.password}
        onChange={(e) => {
          setFormData({ ...formData, password: e.target.value });
          setError('');
        }}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="text-ink-muted hover:text-ink w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-full"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        }
        inputClassName="text-[15px] lg:text-[14px]"
      />

      <label className="inline-flex items-center gap-2 text-[12.5px] text-ink-secondary cursor-pointer select-none">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          className="w-4 h-4 rounded accent-[var(--accent)]"
        />
        <span>Remember me on this device</span>
      </label>

      <Button
        type="submit"
        loading={isLoading}
        disabled={!isFormValid}
        rightIcon={ArrowRight}
        className="w-full min-h-[48px] lg:min-h-0"
      >
        Sign In
      </Button>
    </form>
  );
};

export default LoginForm;
