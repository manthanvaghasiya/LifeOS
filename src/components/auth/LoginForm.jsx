import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
import { Input, Button } from '../ui/ds';

const LoginForm = ({ mobileNative = false }) => {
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
      if (mobileNative) Haptics.success();
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message
        || (!err.response
          ? 'Cannot reach server right now. Check internet or try again in a moment.'
          : 'Invalid credentials. Please try again.');
      setError(msg);
      toast.error(msg);
      if (mobileNative) Haptics.error();
    } finally {
      setIsLoading(false);
    }
  };

  if (mobileNative) {
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 px-3.5 py-2.5 rounded-2xl bg-negative-soft text-negative text-[12.5px] font-semibold"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-[12px] font-semibold text-[#5B6278] dark:text-[#A3ACC4] pl-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-[18px] h-[18px] text-[#8E95A9] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setError(''); }}
              className="w-full h-[52px] pl-11 pr-4 rounded-[16px] bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#E8ECF4] dark:border-[#28324E] focus:border-[#5B67F1] focus:bg-white dark:focus:bg-[#141A2C] text-[15px] text-ink placeholder:text-[#8E95A9] outline-none transition-all"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[12px] font-semibold text-[#5B6278] dark:text-[#A3ACC4] pl-1">
            Password
          </label>
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-[#8E95A9] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => { setFormData({ ...formData, password: e.target.value }); setError(''); }}
              className="w-full h-[52px] pl-11 pr-12 rounded-[16px] bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#E8ECF4] dark:border-[#28324E] focus:border-[#5B67F1] focus:bg-white dark:focus:bg-[#141A2C] text-[15px] text-ink placeholder:text-[#8E95A9] outline-none transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#8E95A9] absolute right-1.5 top-1/2 -translate-y-1/2 tap-scale"
            >
              {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#5B6278] dark:text-[#A3ACC4] pl-0.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 rounded accent-[#5B67F1]"
          />
          <span>Remember me on this device</span>
        </label>

        <button
          type="submit"
          disabled={!isFormValid || isLoading}
          className="w-full h-[52px] rounded-full bg-[#1A2138] dark:bg-[#5B67F1] disabled:opacity-45 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(26,33,56,0.35)] tap-scale mt-1"
        >
          {isLoading ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : (
            <>
              <span>Sign In</span>
              <ArrowRight className="w-[18px] h-[18px]" />
            </>
          )}
        </button>
      </form>
    );
  }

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
