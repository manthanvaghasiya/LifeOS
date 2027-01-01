import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Phone, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Haptics } from '../../utils/haptics';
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

const SignupForm = ({ mobileNative = false }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [requestSent, setRequestSent] = useState(null);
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

      if (data?.pendingApproval) {
        setRequestSent({
          name: formData.fullName.trim(),
          email: formData.email.trim(),
          mobileNumber: formData.mobileNumber.trim(),
          message: data.message,
        });
        toast.success('Access request sent for approval!');
        if (mobileNative) Haptics.success();
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      window.dispatchEvent(new Event('authChange'));
      toast.success(`Welcome, ${data.name}!`);
      if (mobileNative) Haptics.success();
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setErrors({ submit: msg });
      toast.error(msg);
      if (mobileNative) Haptics.error();
    } finally {
      setIsLoading(false);
    }
  };

  const meta = STRENGTH_META[strength];

  if (requestSent) {
    return (
      <div className="p-6 rounded-2xl bg-positive-soft/45 border border-positive/25 text-center space-y-3">
        <span className="w-12 h-12 rounded-full bg-positive text-white inline-flex items-center justify-center mx-auto shadow-md">
          <CheckCircle2 className="w-6 h-6" />
        </span>
        <h3 className="text-[18px] font-bold text-ink">Request Sent for Approval!</h3>
        <p className="text-[13px] text-ink-secondary leading-relaxed">
          LifeOS is currently a private personal app. We&apos;ve sent your request to the owner for approval.
        </p>
        <div className="p-3 rounded-xl bg-surface border border-line text-left text-[12.5px] space-y-1">
          <div><span className="text-ink-muted">Name:</span> <strong className="text-ink">{requestSent.name}</strong></div>
          <div><span className="text-ink-muted">Email:</span> <strong className="text-ink">{requestSent.email}</strong></div>
          <div><span className="text-ink-muted">Mobile:</span> <strong className="num text-ink">{requestSent.mobileNumber}</strong></div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-2 w-full h-11 rounded-full bg-[#1A2138] text-white text-[13.5px] font-semibold"
        >
          Back to Sign In
        </button>
      </div>
    );
  }

  if (mobileNative) {
    const fieldCls =
      'w-full h-[52px] pl-11 pr-4 rounded-[16px] bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#E8ECF4] dark:border-[#28324E] focus:border-[#5B67F1] focus:bg-white dark:focus:bg-[#141A2C] text-[15px] text-ink placeholder:text-ink-muted outline-none transition-all';

    return (
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errors.submit && (
          <div role="alert" className="flex items-start gap-2 px-3.5 py-2.5 rounded-2xl bg-negative-soft text-negative text-[12.5px] font-semibold">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errors.submit}</span>
          </div>
        )}

        <div className="space-y-1">
          <div className="relative">
            <User className="w-[18px] h-[18px] text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              placeholder="Full Name"
              value={formData.fullName}
              onChange={(e) => { setFormData({ ...formData, fullName: e.target.value }); setErrors((prev) => ({ ...prev, fullName: '' })); }}
              className={fieldCls}
            />
          </div>
          {errors.fullName && <p className="text-[11px] font-semibold text-negative pl-1">{errors.fullName}</p>}
        </div>

        <div className="space-y-1">
          <div className="relative">
            <Phone className="w-[18px] h-[18px] text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="tel"
              placeholder="10-digit Mobile Number"
              value={formData.mobileNumber}
              onChange={(e) => { setFormData({ ...formData, mobileNumber: e.target.value }); setErrors((prev) => ({ ...prev, mobileNumber: '' })); }}
              className={`${fieldCls} num`}
            />
          </div>
          {errors.mobileNumber && <p className="text-[11px] font-semibold text-negative pl-1">{errors.mobileNumber}</p>}
        </div>

        <div className="space-y-1">
          <div className="relative">
            <Mail className="w-[18px] h-[18px] text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              autoComplete="email"
              placeholder="Email Address"
              value={formData.email}
              onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setErrors((prev) => ({ ...prev, email: '' })); }}
              className={fieldCls}
            />
          </div>
          {errors.email && <p className="text-[11px] font-semibold text-negative pl-1">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="relative">
            <Lock className="w-[18px] h-[18px] text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Password (min 6 chars)"
              value={formData.password}
              onChange={(e) => { setFormData({ ...formData, password: e.target.value }); setErrors((prev) => ({ ...prev, password: '' })); }}
              className={`${fieldCls} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-ink-muted absolute right-1.5 top-1/2 -translate-y-1/2 tap-scale"
            >
              {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
            </button>
          </div>
          {formData.password && meta && (
            <div className="space-y-1 px-1">
              <div className="flex h-1 gap-1">
                {[1, 2, 3, 4].map((lvl) => (
                  <div key={lvl} className={`h-full flex-1 rounded-full transition-colors ${strength >= lvl ? meta.bar : 'bg-subtle'}`} />
                ))}
              </div>
              <p className={`text-[11px] font-semibold ${meta.text}`}>Strength: {meta.label}</p>
            </div>
          )}
          {errors.password && <p className="text-[11px] font-semibold text-negative pl-1">{errors.password}</p>}
        </div>

        <div className="space-y-1 pt-0.5">
          <label className="inline-flex items-start gap-2 text-[12px] text-[#5B6278] dark:text-[#A3ACC4] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => { setAgreeTerms(e.target.checked); setErrors((prev) => ({ ...prev, terms: '' })); }}
              className="w-4 h-4 mt-0.5 rounded accent-[#5B67F1] shrink-0"
            />
            <span>I understand my data is stored securely and can be exported anytime.</span>
          </label>
          {errors.terms && <p className="text-[11px] font-semibold text-negative pl-1">{errors.terms}</p>}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-[52px] rounded-full bg-[#1A2138] dark:bg-[#5B67F1] disabled:opacity-45 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(26,33,56,0.35)] tap-scale mt-1"
        >
          {isLoading ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : (
            <>
              <span>Create Free Account</span>
              <ArrowRight className="w-[18px] h-[18px]" />
            </>
          )}
        </button>
      </form>
    );
  }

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
