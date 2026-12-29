import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Phone, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Input, Button } from '../ui/ds';

const getStrength = (pwd = '') => {
  let score = 0;
  if (pwd.length > 5) score += 1;
  if (pwd.length > 8) score += 1;
  if (/[A-Z]/.test(pwd)) score += 1;
  if (/[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  return Math.min(score, 4);
};

const STRENGTH_META = {
  1: { label: 'Weak', bar: 'bg-negative', text: 'text-negative' },
  2: { label: 'Fair', bar: 'bg-warning', text: 'text-warning' },
  3: { label: 'Good', bar: 'bg-accent', text: 'text-accent' },
  4: { label: 'Strong', bar: 'bg-positive', text: 'text-positive' },
};

const SignupForm = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    password: '',
  });

  const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const isValidName = (name) => name.trim().length >= 2;
  const isValidMobile = (mobile) => /^[0-9]{10}$/.test(mobile.replace(/[- ]/g, ''));
  const strength = getStrength(formData.password);

  const validate = () => {
    const next = {};
    if (!isValidName(formData.fullName)) next.fullName = 'Name must be at least 2 characters.';
    if (!isValidMobile(formData.mobileNumber)) next.mobileNumber = 'Enter a valid 10-digit mobile number.';
    if (!isValidEmail(formData.email)) next.email = 'Enter a valid email address.';
    if (strength < 2) next.password = 'Use a stronger password with numbers or uppercase letters.';
    if (!agreeTerms) next.terms = 'Please accept the terms to continue.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setIsLoading(true);
    try {
      const { data } = await API.post('/auth/register', {
        name: formData.fullName.trim(),
        mobileNumber: formData.mobileNumber.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      window.dispatchEvent(new Event('authChange'));
      toast.success(`Welcome, ${data.name}!`);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setErrors({ submit: msg });
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const meta = STRENGTH_META[strength];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errors.submit && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-[10px] bg-negative-soft text-negative text-[12.5px] font-medium">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errors.submit}</span>
        </div>
      )}

      <Input
        label="Full Name"
        leftIcon={User}
        placeholder="Manthan Vaghasiya"
        value={formData.fullName}
        error={errors.fullName}
        onChange={(e) => {
          setFormData({ ...formData, fullName: e.target.value });
          setErrors((prev) => ({ ...prev, fullName: '' }));
        }}
      />

      <Input
        label="Mobile Number"
        type="tel"
        leftIcon={Phone}
        placeholder="9876543210"
        value={formData.mobileNumber}
        error={errors.mobileNumber}
        inputClassName="num"
        onChange={(e) => {
          setFormData({ ...formData, mobileNumber: e.target.value });
          setErrors((prev) => ({ ...prev, mobileNumber: '' }));
        }}
      />

      <Input
        label="Email Address"
        type="email"
        leftIcon={Mail}
        autoComplete="email"
        placeholder="you@example.com"
        value={formData.email}
        error={errors.email}
        onChange={(e) => {
          setFormData({ ...formData, email: e.target.value });
          setErrors((prev) => ({ ...prev, email: '' }));
        }}
      />

      <div className="space-y-1.5">
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          leftIcon={Lock}
          autoComplete="new-password"
          placeholder="Min 6 characters"
          value={formData.password}
          error={errors.password}
          onChange={(e) => {
            setFormData({ ...formData, password: e.target.value });
            setErrors((prev) => ({ ...prev, password: '' }));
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
        {formData.password && meta && (
          <div className="space-y-1 pt-0.5">
            <div className="flex h-1 gap-1">
              {[1, 2, 3, 4].map((lvl) => (
                <div
                  key={lvl}
                  className={`h-full flex-1 rounded-full transition-colors ${strength >= lvl ? meta.bar : 'bg-subtle'}`}
                />
              ))}
            </div>
            <p className={`text-[11px] font-medium ${meta.text}`}>Strength: {meta.label}</p>
          </div>
        )}
      </div>

      <div className="space-y-1">
        <label className="inline-flex items-start gap-2 text-[12px] text-ink-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreeTerms}
            onChange={(e) => {
              setAgreeTerms(e.target.checked);
              setErrors((prev) => ({ ...prev, terms: '' }));
            }}
            className="w-4 h-4 mt-0.5 rounded accent-[var(--accent)] shrink-0"
          />
          <span>I understand my data is stored securely and can be exported anytime.</span>
        </label>
        {errors.terms && <p className="text-[11.5px] font-medium text-negative">{errors.terms}</p>}
      </div>

      <Button type="submit" loading={isLoading} rightIcon={ArrowRight} className="w-full min-h-[48px] lg:min-h-0">
        Create Free Account
      </Button>
    </form>
  );
};

export default SignupForm;
