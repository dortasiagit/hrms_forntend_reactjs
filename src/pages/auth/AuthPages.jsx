import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, User, KeyRound, Smartphone, Fingerprint, ShieldCheck, Building2, ArrowLeft } from 'lucide-react';
import { startAuthentication } from '@simplewebauthn/browser';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, Select } from '../../components/ui/UIKit.jsx';

export function LoginPage() {
  const [params] = useSearchParams();
  const modeParam = params.get('method');
  const navigate = useNavigate();
  const { applyAuthResult, showToast } = useAuth();

  const [mode, setMode] = useState(modeParam === 'email-otp' ? 'otp' : modeParam === 'employee' ? 'employee' : 'password');
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'employee' && companies.length === 0) {
      api.get('/api/v1/auth/authentication/login/companies').then((r) => {
        if (r.data?.companies) {
          setCompanies(r.data.companies);
          if (r.data.companies[0]) setCompanyId(r.data.companies[0].id);
        }
      }).catch(() => {});
    }
  }, [mode, companies.length]);

  const handleAfterAuth = (data) => {
    applyAuthResult(data);
    if (data.mfaRequired || !data.mfaVerified) {
      navigate('/mfa-challenge');
      return;
    }
    navigate(data.user?.onboarded ? '/dashboard' : '/setup-account');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'otp') {
        const res = await api.post('/api/v1/auth/authentication/otp/send', { email, purpose: 'email' });
        if (!res.data?.success) {
          setError(res.data?.message || 'Could not send OTP.');
          return;
        }
        showToast(res.data.message || 'Verification code sent.', 'success');
        navigate(`/verify-otp?email=${encodeURIComponent(email)}&purpose=email`);
        return;
      }

      const url =
        mode === 'employee'
          ? '/api/v1/auth/authentication/employee-login'
          : '/api/v1/auth/authentication/login';
      const payload = mode === 'employee' ? { companyId, email, password } : { email, password };
      const res = await api.post(url, payload);

      if (!res.data?.success) {
        if (res.data?.requiresVerification) {
          navigate(`/verify-otp?email=${encodeURIComponent(res.data.email || email)}&purpose=signup`);
          return;
        }
        setError(res.data?.message || 'Invalid credentials.');
        return;
      }
      handleAfterAuth(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onPasskeyLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const optRes = await api.post('/api/v1/auth/authentication/passkey/options', { email });
      if (!optRes.data?.success) throw new Error(optRes.data?.message || 'Passkey unavailable.');
      const assertion = await startAuthentication({ optionsJSON: optRes.data.options });
      const verRes = await api.post('/api/v1/auth/authentication/passkey/verify', {
        challengeKey: optRes.data.challengeKey,
        email,
        credential: assertion,
      });
      if (!verRes.data?.success) throw new Error(verRes.data?.message || 'Passkey verification failed.');
      handleAfterAuth(verRes.data);
    } catch (err) {
      setError(err?.message || 'Passkey sign-in cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="xp-auth-card">
      <div>
        <h2>Sign in to Xentra People</h2>
        <p className="xp-auth-sub">Enter your credentials to access your organization workspace.</p>
      </div>

      <div className="xp-tabs" style={{ marginBottom: 4 }}>
        <button type="button" className={`xp-tab ${mode === 'password' ? 'xp-tab--active' : ''}`} onClick={() => setMode('password')}>
          Password
        </button>
        <button type="button" className={`xp-tab ${mode === 'otp' ? 'xp-tab--active' : ''}`} onClick={() => setMode('otp')}>
          Email OTP
        </button>
        <button type="button" className={`xp-tab ${mode === 'employee' ? 'xp-tab--active' : ''}`} onClick={() => setMode('employee')}>
          Employee Login
        </button>
      </div>

      {error && <div className="xp-auth-alert">{error}</div>}

      <form onSubmit={onSubmit} className="xp-stack">
        {mode === 'employee' && (
          <Select
            id="companyId"
            label="Company"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            options={
              companies.length
                ? companies.map((c) => ({ value: c.id, label: c.name }))
                : [{ value: '', label: 'No companies found yet' }]
            }
            required
          />
        )}
        <Input
          id="email"
          label="Work Email"
          type="email"
          placeholder="you@company.com"
          icon={Mail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {mode !== 'otp' && (
          <Input
            id="password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}
        {mode !== 'otp' && (
          <div className="xp-row-between">
            <Link to="/try-different-method" className="xp-auth-link">Try another method</Link>
            <Link to="/forgot-password" className="xp-auth-link">Forgot password?</Link>
          </div>
        )}
        <Button type="submit" fullWidth size="lg" loading={loading}>
          {mode === 'otp' ? 'Send 6-Digit Code' : 'Sign In'}
        </Button>
      </form>

      <div className="xp-auth-divider">OR</div>

      <Button variant="secondary" fullWidth onClick={onPasskeyLogin} disabled={loading}>
        <Fingerprint size={18} /> Login with Passkey
      </Button>

      <p style={{ textAlign: 'center', fontSize: 13.5, color: '#6b7280', margin: 0 }}>
        Don&apos;t have an account?{' '}
        <Link to="/create-new-account" className="xp-auth-link">
          Create account
        </Link>
      </p>
    </div>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/authentication/signup', { fullName, email, password });
      if (!res.data?.success) {
        setError(res.data?.message || 'Sign-up failed.');
        return;
      }
      showToast('Account created! Check your email (or server console in dev) for the OTP.', 'success');
      navigate(`/verify-otp?email=${encodeURIComponent(email)}&purpose=signup`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="xp-auth-card">
      <div>
        <h2>Create your account</h2>
        <p className="xp-auth-sub">Get started with Xentra People HRMS in minutes.</p>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      <form onSubmit={onSubmit} className="xp-stack">
        <Input id="fullName" label="Full Name" icon={User} placeholder="Alex Rivera" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        <Input id="email" label="Work Email" type="email" icon={Mail} placeholder="alex@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input id="password" label="Password" type="password" icon={Lock} placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Input id="confirm" label="Confirm Password" type="password" icon={Lock} placeholder="Re-enter password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <Button type="submit" fullWidth size="lg" loading={loading}>Create Account</Button>
      </form>
      <p style={{ textAlign: 'center', fontSize: 13.5, color: '#6b7280', margin: 0 }}>
        Already have an account? <Link to="/login" className="xp-auth-link">Sign in</Link>
      </p>
    </div>
  );
}

export function VerifyOtpPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { applyAuthResult, showToast } = useAuth();
  const email = params.get('email') || '';
  const purpose = params.get('purpose') || 'signup';

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const refs = useRef([]);

  const setDigit = (idx, val) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (clean && idx < 5) refs.current[idx + 1]?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < 6) return setError('Enter the full 6-digit code.');
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/authentication/otp/verify', { email, code, purpose });
      if (!res.data?.success) {
        setError(res.data?.message || 'Invalid verification code.');
        return;
      }
      applyAuthResult(res.data);
      showToast('Email verified!', 'success');
      if (res.data.mfaRequired) navigate('/mfa-challenge');
      else navigate(res.data.user?.onboarded ? '/dashboard' : '/setup-account');
    } catch {
      setError('Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setError('');
    const res = await api.post('/api/v1/auth/authentication/otp/send', { email, purpose });
    if (res.data?.success) showToast('New code sent.', 'success');
    else setError(res.data?.message || 'Could not resend code.');
  };

  return (
    <div className="xp-auth-card">
      <Link to="/login" className="xp-auth-link xp-row" style={{ width: 'fit-content' }}>
        <ArrowLeft size={16} /> Back to login
      </Link>
      <div>
        <h2>Verify your email</h2>
        <p className="xp-auth-sub">Enter the 6-digit code sent to <strong>{email}</strong>.</p>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      <form onSubmit={onSubmit} className="xp-stack">
        <div className="xp-otp-row">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
              }}
              className="xp-otp-box"
            />
          ))}
        </div>
        <Button type="submit" fullWidth size="lg" loading={loading}>Verify Code</Button>
      </form>
      <div className="xp-row-between">
        <span className="xp-muted">Didn&apos;t receive a code?</span>
        <button type="button" className="xp-auth-link" style={{ background: 'none', border: 'none' }} onClick={onResend}>
          Resend code
        </button>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const [mode, setMode] = useState('request'); // 'request' (HR-approved per v2.0) | 'complete'
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submitRequest = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/reset-request', { email, reason });
      if (!res.data?.success) return setError(res.data?.message || 'Unable to submit request.');
      setInfo(res.data.message);
      showToast('Request submitted for HR verification.', 'success');
    } finally {
      setLoading(false);
    }
  };

  const completeReset = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/reset-complete', { token, newPassword: password });
      if (!res.data?.success) return setError(res.data?.message || 'Reset failed.');
      showToast('Password updated. All previous sessions were revoked.', 'success');
      navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="xp-auth-card">
      <Link to="/login" className="xp-auth-link xp-row" style={{ width: 'fit-content' }}>
        <ArrowLeft size={16} /> Back to login
      </Link>
      <div>
        <h2>Password Reset</h2>
        <p className="xp-auth-sub">Request an HR-authorised password reset, or complete one with your token.</p>
      </div>
      <div className="xp-tabs">
        <button type="button" className={`xp-tab ${mode === 'request' ? 'xp-tab--active' : ''}`} onClick={() => setMode('request')}>Request HR Reset</button>
        <button type="button" className={`xp-tab ${mode === 'complete' ? 'xp-tab--active' : ''}`} onClick={() => setMode('complete')}>Use Reset Token</button>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      {info && <div className="xp-auth-alert xp-auth-alert--success">{info}</div>}
      {mode === 'request' ? (
        <form onSubmit={submitRequest} className="xp-stack">
          <Input id="email" label="Work Email" type="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input id="reason" label="Reason / Note (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button type="submit" fullWidth size="lg" loading={loading}>Request Password Reset</Button>
        </form>
      ) : (
        <form onSubmit={completeReset} className="xp-stack">
          <Input id="token" label="Single-Use Reset Token (from HR)" icon={KeyRound} value={token} onChange={(e) => setToken(e.target.value)} required />
          <Input id="password" label="New Password (min 8 chars)" type="password" icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" fullWidth size="lg" loading={loading}>Update Password</Button>
        </form>
      )}
    </div>
  );
}

export function MfaChallengePage() {
  const navigate = useNavigate();
  const { applyAuthResult, showToast } = useAuth();
  const [mode, setMode] = useState('totp');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const url =
        mode === 'recovery'
          ? '/api/v1/auth/resource/mfa/recovery-key/verify'
          : '/api/v1/auth/resource/mfa/totp/verify';
      const body = mode === 'recovery' ? { recoveryKey: code } : { code };
      const res = await api.post(url, body);
      if (!res.data?.success) return setError(res.data?.message || 'Verification failed.');
      applyAuthResult(res.data);
      showToast('Two-factor verified!', 'success');
      navigate(res.data.user?.onboarded ? '/dashboard' : '/setup-account');
    } finally {
      setLoading(false);
    }
  };

  const triggerMobile = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/resource/mfa/mobile/challenge');
      const requestId = res.data?.requestId;
      if (!requestId) return setError('Could not send approval request.');
      showToast('Approval prompt sent to your linked phone.', 'info');
      const timer = setInterval(async () => {
        const s = await api.get(`/api/v1/auth/resource/mfa/mobile/status/${requestId}`);
        if (s.data?.status === 'approved' && s.data?.accessToken) {
          clearInterval(timer);
          applyAuthResult(s.data);
          navigate(s.data.user?.onboarded ? '/dashboard' : '/setup-account');
        } else if (s.data?.status === 'denied' || s.data?.status === 'expired') {
          clearInterval(timer);
          setLoading(false);
          setError(`Mobile approval ${s.data.status}.`);
        }
      }, 2000);
    } catch {
      setLoading(false);
      setError('Failed to contact mobile approval service.');
    }
  };

  return (
    <div className="xp-auth-card">
      <div className="xp-empty-icon">
        <ShieldCheck size={28} />
      </div>
      <div>
        <h2>Two-Factor Verification</h2>
        <p className="xp-auth-sub">Complete the second factor to unlock your workspace.</p>
      </div>
      <div className="xp-tabs">
        <button type="button" className={`xp-tab ${mode === 'totp' ? 'xp-tab--active' : ''}`} onClick={() => setMode('totp')}>Authenticator</button>
        <button type="button" className={`xp-tab ${mode === 'recovery' ? 'xp-tab--active' : ''}`} onClick={() => setMode('recovery')}>Recovery Key</button>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      <form onSubmit={submit} className="xp-stack">
        <Input
          id="mfaCode"
          label={mode === 'recovery' ? 'Recovery Key' : '6-Digit Code'}
          placeholder={mode === 'recovery' ? 'XXXX-XXXX' : '123456'}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
        />
        <Button type="submit" fullWidth size="lg" loading={loading}>Verify & Continue</Button>
      </form>
      <Button variant="secondary" fullWidth onClick={triggerMobile} disabled={loading}>
        <Smartphone size={18} /> Approve on Xentra Mobile
      </Button>
    </div>
  );
}

export function TryDifferentMethodPage() {
  const methods = [
    { title: 'Email OTP / Backup Email', desc: 'Get a 6-digit sign-in code via email.', icon: Mail, to: '/login?method=email-otp' },
    { title: 'Passkey / Touch ID', desc: 'Sign in securely with biometrics or security key.', icon: Fingerprint, to: '/login' },
    { title: 'Employee Company Login', desc: 'Sign in using your company workspace ID.', icon: Building2, to: '/login?method=employee' },
    { title: 'Password Recovery', desc: 'Reset a forgotten password via OTP.', icon: KeyRound, to: '/forgot-password' },
  ];
  return (
    <div className="xp-auth-card">
      <Link to="/login" className="xp-auth-link xp-row" style={{ width: 'fit-content' }}>
        <ArrowLeft size={16} /> Back to login
      </Link>
      <div>
        <h2>Try a different method</h2>
        <p className="xp-auth-sub">Choose how you would like to verify your identity.</p>
      </div>
      <div className="xp-stack">
        {methods.map((m) => (
          <Link key={m.title} to={m.to} className="xp-card" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div className="xp-kpi-icon"><m.icon size={20} /></div>
            <div>
              <strong style={{ display: 'block', color: '#0f172a' }}>{m.title}</strong>
              <span className="xp-muted">{m.desc}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ConfirmPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { showToast } = useAuth();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/resource/security/reauth/password', { password });
      if (!res.data?.success) return setError(res.data?.message || 'Incorrect password.');
      showToast('Identity confirmed.', 'success');
      const returnTo = params.get('returnTo') || '/dashboard/settings/security/sessions';
      navigate(`${returnTo}?verified=true`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="xp-auth-card">
      <div>
        <h2>Confirm your password</h2>
        <p className="xp-auth-sub">Please re-enter your password before performing this sensitive action.</p>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      <form onSubmit={submit} className="xp-stack">
        <Input id="pwd" type="password" label="Current Password" icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" fullWidth size="lg" loading={loading}>Confirm & Continue</Button>
      </form>
    </div>
  );
}
