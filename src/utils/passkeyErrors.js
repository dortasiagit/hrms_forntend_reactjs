/**
 * Converts raw browser WebAuthn / @simplewebauthn/browser errors into
 * clean, user-friendly messages (no raw W3C specification URLs).
 */
export function formatPasskeyError(err, action = 'sign in') {
  const name = err?.name || '';
  const msg = String(err?.message || '').toLowerCase();

  if (typeof window !== 'undefined' && !window.PublicKeyCredential) {
    return 'Passkeys are not supported in this browser. Use Password or Email OTP instead.';
  }
  if (name === 'NotAllowedError' || msg.includes('timed out') || msg.includes('not allowed')) {
    return action === 'register'
      ? 'Passkey setup was cancelled or timed out. Please try again.'
      : 'Passkey sign-in was cancelled, timed out, or no passkey is saved on this device. Register one under Settings → 2FA & Passkeys after signing in.';
  }
  if (name === 'InvalidStateError') {
    return 'A passkey from this device is already registered for your account.';
  }
  if (name === 'NotSupportedError') {
    return 'This device or browser does not support the requested passkey option.';
  }
  if (name === 'SecurityError') {
    return 'Passkeys require localhost or HTTPS. Open the app at http://localhost:4300 to use passkeys.';
  }
  if (name === 'AbortError') {
    return 'The passkey request was cancelled.';
  }
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  // Strip any W3C doc links if present
  const cleaned = String(err?.message || '').replace(/See:\s*https?:\/\/\S+/gi, '').trim();
  return cleaned || `Passkey ${action === 'register' ? 'registration' : 'sign-in'} failed. Please try again.`;
}
