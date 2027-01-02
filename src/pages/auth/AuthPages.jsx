import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, User, KeyRound, Smartphone, Fingerprint, ShieldCheck, ArrowLeft, Building2 } from 'lucide-react';
import { startAuthentication } from '@simplewebauthn/browser';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input } from '../../components/ui/UIKit.jsx';
import { formatPasskeyError } from '../../utils/passkeyErrors.js';

export function LoginPage() {
  const [params] = useSearchParams();
  const modeParam = params.get('method');
  const navigate = useNavigate();
  const { applyAuthResult, showToast } = useAuth();

  const [mode, setMode] = useState(modeParam === 'email-otp' ? 'otp' : 'password');
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [companyChoices, setCompanyChoices] = useState(null);
  const [pendingAuth, setPendingAuth] = useState(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [switchingCompanyId, setSwitchingCompanyId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAfterAuth = (data) => {
    if (data.mfaRequired || !data.mfaVerified) {
      applyAuthResult(data);
      navigate('/mfa-challenge');
      return;
    }
    const list = Array.isArray(data.companies) ? data.companies : [];
    if (list.length > 1) {
      // Do NOT call applyAuthResult yet — otherwise GuestGuard redirects /login -> /dashboard immediately!
      setPendingAuth(data);
      setSelectedCompanyId(list[0].id);
      setCompanyChoices(list);
      return;
    }
    applyAuthResult(data);
    navigate(data.user?.onboarded ? '/dashboard' : '/setup-account');
  };

  const onChooseCompany = async (companyId) => {
    setError('');
    setSwitchingCompanyId(companyId);
    try {
      const headers = pendingAuth?.accessToken
        ? { Authorization: `Bearer ${pendingAuth.accessToken}` }
        : undefined;
      const res = await api.post(
        '/api/v1/auth/resource/switch-company',
        { companyId },
        headers ? { headers } : undefined
      );
      if (!res.data?.success) {
        setError(res.data?.message || 'Could not open this company.');
        return;
      }
      applyAuthResult({
        ...res.data,
        refreshToken: res.data.refreshToken || pendingAuth?.refreshToken,
        mfaVerified: true,
      });
      setPendingAuth(null);
      navigate(res.data.user?.onboarded ? '/dashboard' : '/setup-account');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not open this company.');
    } finally {
      setSwitchingCompanyId('');
    }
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

      const res = await api.post('/api/v1/auth/authentication/login', { email, password });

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
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      setError('Passkeys are not supported in this browser. Use Password or Email OTP instead.');
      return;
    }
    setLoading(true);
    try {
      const optRes = await api.post('/api/v1/auth/authentication/passkey/options', { email: email.trim() });
      if (!optRes.data?.success) {
        setError(optRes.data?.message || 'Passkey sign-in is not available for this account.');
        return;
      }
      const assertion = await startAuthentication({ optionsJSON: optRes.data.options });
      const verRes = await api.post('/api/v1/auth/authentication/passkey/verify', {
        challengeKey: optRes.data.challengeKey,
        email: email.trim(),
        credential: assertion,
      });
      if (!verRes.data?.success) {
        setError(verRes.data?.message || 'Passkey verification failed.');
        return;
      }
      handleAfterAuth(verRes.data);
    } catch (err) {
      setError(formatPasskeyError(err, 'login'));
    } finally {
      setLoading(false);
    }
  };

  if (companyChoices) {
    return (
      <div className="xp-auth-card xp-auth-card--elevated">
        <div className="xp-auth-header">
          <div className="xp-auth-card-badge">
            <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra People" />
          </div>
          <h2>Choose company</h2>
          <p className="xp-auth-sub">Select which company workspace you want to open.</p>
        </div>

        {error && <div className="xp-auth-alert">{error}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedCompanyId) onChooseCompany(selectedCompanyId);
          }}
          className="xp-stack"
          style={{ gap: 15 }}
        >
          <div className="xp-field">
            <label htmlFor="choose-company-select" className="xp-label">
              Company <span className="xp-req">*</span>
            </label>
            <div className="xp-input-wrap">
              <Building2 size={16} className="xp-input-icon" aria-hidden="true" />
              <select
                id="choose-company-select"
                className="xp-input"
                style={{ paddingLeft: 38 }}
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                required
              >
                {companyChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.loginRole || c.role || 'Member'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button type="submit" fullWidth size="lg" loading={Boolean(switchingCompanyId)} className="xp-auth-submit">
            Continue
          </Button>
        </form>

        <button
          type="button"
          className="xp-auth-link"
          style={{ marginTop: 16, background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => { setCompanyChoices(null); setPendingAuth(null); setSelectedCompanyId(''); setError(''); }}
        >
          <ArrowLeft size={14} /> Use a different account
        </button>
      </div>
    );
  }

  return (
    <div className="xp-auth-card xp-auth-card--elevated">
      <div className="xp-auth-header">
        <div className="xp-auth-card-badge">
          <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra People" />
        </div>
        <h2>Welcome back</h2>
        <p className="xp-auth-sub">Sign in to your <strong>Xentra People</strong> workspace.</p>
      </div>

      <div className="xp-segmented" role="tablist" aria-label="Sign-in method">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          className={`xp-segmented-btn ${mode === 'password' ? 'xp-segmented-btn--active' : ''}`}
          onClick={() => { setError(''); setMode('password'); }}
        >
          <Lock size={14} /> Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'otp'}
          className={`xp-segmented-btn ${mode === 'otp' ? 'xp-segmented-btn--active' : ''}`}
          onClick={() => { setError(''); setMode('otp'); }}
        >
          <Mail size={14} /> Email OTP
        </button>
      </div>

      {error && <div className="xp-auth-alert">{error}</div>}

      <form onSubmit={onSubmit} className="xp-stack" style={{ gap: 15 }}>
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
        <Button type="submit" fullWidth size="lg" loading={loading} className="xp-auth-submit">
          {mode === 'otp' ? 'Send 6-Digit Code' : 'Sign In'}
        </Button>
      </form>

      <div className="xp-auth-divider">or continue with</div>

      <Button variant="secondary" fullWidth size="lg" onClick={onPasskeyLogin} disabled={loading} className="xp-auth-passkey">
        <Fingerprint size={18} /> Login with Passkey
      </Button>

      <p className="xp-auth-switch">
        Don&apos;t have an account?{' '}
        <Link to="/create-new-account" className="xp-auth-link">
          Create account
        </Link>
      </p>

      <div className="xp-auth-trust">
        <ShieldCheck size={14} />
        <span>Secured with RS256 encryption &amp; 2FA</span>
      </div>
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
  const [secondsLeft, setSecondsLeft] = useState(60);
  const refs = useRef([]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  const setDigit = (idx, val) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (clean && idx < 5) refs.current[idx + 1]?.focus();
  };

  const handlePaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    refs.current[focusIdx]?.focus();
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
    if (secondsLeft > 0) return;
    setError('');
    const res = await api.post('/api/v1/auth/authentication/otp/send', { email, purpose });
    if (res.data?.success) {
      setSecondsLeft(res.data.resendAfter || 60);
      showToast('New code sent.', 'success');
    } else {
      setError(res.data?.message || 'Could not resend code.');
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="xp-auth-card xp-otp-card">
      <div>
        <h2>OTP verification</h2>
        <p className="xp-auth-sub">
          Please enter the 6-digit OTP sent to <strong>{email || 'your registered email'}</strong> to complete your verification.
        </p>
      </div>
      {error && <div className="xp-auth-alert">{error}</div>}
      <form onSubmit={onSubmit} className="xp-stack" style={{ gap: 16 }}>
        <div className="xp-otp-row" onPaste={handlePaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={1}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
              }}
              aria-label={`OTP digit ${i + 1}`}
              className={`xp-otp-box ${d ? 'xp-otp-box--filled' : ''}`}
            />
          ))}
        </div>

        <div className="xp-otp-meta">
          <span>
            Remaining time: <span className="xp-otp-timer">{mm}:{ss}s</span>
          </span>
          <span>
            Didn&apos;t get the code?{' '}
            <button
              type="button"
              className="xp-auth-link"
              disabled={secondsLeft > 0}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: 'inherit',
                opacity: secondsLeft > 0 ? 0.45 : 1,
                cursor: secondsLeft > 0 ? 'not-allowed' : 'pointer',
              }}
              onClick={onResend}
            >
              Resend
            </button>
          </span>
        </div>

        <div className="xp-stack" style={{ gap: 10, marginTop: 4 }}>
          <Button type="submit" fullWidth size="lg" loading={loading} className="xp-btn--pill">
            Verify
          </Button>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            size="lg"
            className="xp-btn--pill"
            onClick={() => navigate('/login')}
          >
            Cancel
          </Button>
        </div>
      </form>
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
    { title: 'Password Recovery', desc: 'Request a password reset verified by HR.', icon: KeyRound, to: '/forgot-password' },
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
