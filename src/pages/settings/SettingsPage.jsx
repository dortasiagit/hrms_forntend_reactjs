import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { startRegistration } from '@simplewebauthn/browser';
import { User, Building2, MapPin, ShieldCheck, Bell, KeyRound, Fingerprint, Laptop, Plus, Trash2, Edit3, Upload, Mail, Lock, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Input, Select, Badge, Modal, Avatar } from '../../components/ui/UIKit.jsx';
import { formatPasskeyError } from '../../utils/passkeyErrors.js';
import {
  sanitizeCoordinateInput,
  handleCoordinateKeyDown,
  formatCoordinate,
  parseCoordinatePair,
  parseSingleCoordinate,
  validateLatitude,
  validateLongitude,
  isSingaporeCoord,
} from '../../utils/coordinates.js';

function PersonalSettings() {
  const { showToast, hydrate, user } = useAuth();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    designation: '',
    nationality: '',
    mobile: '',
    dateOfBirth: '',
    gender: '',
    avatarUrl: '',
    isPublicProfile: true,
    email: '',
    role: '',
    isAdmin: false,
    updatedAt: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [errors, setErrors] = useState({});

  // Backup email flow state
  const [emailInfo, setEmailInfo] = useState({ primaryEmail: '', backupEmail: null, backupEmailVerified: false, backupEmailPending: null });
  const [newBackupEmail, setNewBackupEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);

  // Change password flow state
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdBusy, setPwdBusy] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, eRes] = await Promise.all([
        api.get('/api/v1/hrms/settings/profile'),
        api.get('/api/v1/auth/resource/security/email').catch(() => null),
      ]);
      if (pRes.data?.profile) {
        const p = pRes.data.profile;
        setForm({
          firstName: p.firstName || '',
          lastName: p.lastName || '',
          designation: p.designation || '',
          nationality: p.nationality || '',
          mobile: p.mobile || '',
          dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '',
          gender: p.gender || '',
          avatarUrl: p.avatarUrl || '',
          isPublicProfile: p.isPublicProfile !== undefined ? Boolean(p.isPublicProfile) : true,
          email: p.email || user?.email || '',
          role: p.role || '',
          isAdmin: Boolean(p.isAdmin),
          updatedAt: p.updatedAt || null,
        });
      }
      if (eRes?.data?.success) {
        setEmailInfo({
          primaryEmail: eRes.data.primaryEmail || '',
          backupEmail: eRes.data.backupEmail || null,
          backupEmailVerified: Boolean(eRes.data.backupEmailVerified),
          backupEmailPending: eRes.data.backupEmailPending || null,
        });
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load profile.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return showToast('Please select a valid image file (PNG, JPG, WebP).', 'error');
    }
    if (file.size > 5 * 1024 * 1024) {
      return showToast('Profile photo must be 5 MB or smaller.', 'error');
    }
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('scope', 'profile-avatar');
      const up = await api.post('/api/v1/hrms/files/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (!up.data?.success || !up.data?.url) {
        return showToast(up.data?.message || 'Photo upload failed.', 'error');
      }
      const saveRes = await api.put('/api/v1/hrms/settings/profile', { avatarUrl: up.data.url });
      if (saveRes.data?.success) {
        setForm((prev) => ({ ...prev, avatarUrl: up.data.url, updatedAt: saveRes.data.profile?.updatedAt || prev.updatedAt }));
        await hydrate();
        showToast('Profile photo updated.', 'success');
      } else {
        showToast(saveRes.data?.message || 'Could not save photo URL.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Photo upload failed.', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    try {
      const res = await api.put('/api/v1/hrms/settings/profile', { removeAvatar: true });
      if (res.data?.success) {
        setForm((prev) => ({ ...prev, avatarUrl: '', updatedAt: res.data.profile?.updatedAt || prev.updatedAt }));
        await hydrate();
        showToast('Profile photo removed.', 'success');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to remove photo.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const nextErr = {};
    if (!form.firstName.trim()) nextErr.firstName = 'First name is required.';
    if (form.mobile && !/^[+\d()\-\s]{6,20}$/.test(form.mobile.trim())) {
      nextErr.mobile = 'Enter a valid mobile number (digits, +, -, spaces).';
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    if (form.dateOfBirth && form.dateOfBirth > todayIso) {
      nextErr.dateOfBirth = 'Date of birth cannot be in the future.';
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) {
      return showToast(Object.values(nextErr)[0], 'error');
    }

    setSaving(true);
    try {
      const res = await api.put('/api/v1/hrms/settings/profile', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        designation: form.designation.trim(),
        nationality: form.nationality.trim(),
        mobile: form.mobile.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        isPublicProfile: Boolean(form.isPublicProfile),
      });
      if (!res.data?.success) {
        return showToast(res.data?.message || 'Failed to save profile.', 'error');
      }
      if (res.data.profile) {
        setForm((prev) => ({
          ...prev,
          ...res.data.profile,
          dateOfBirth: res.data.profile.dateOfBirth ? String(res.data.profile.dateOfBirth).slice(0, 10) : '',
        }));
      }
      await hydrate();
      showToast('Profile saved.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendBackupOtp = async (e) => {
    e.preventDefault();
    const target = newBackupEmail.trim().toLowerCase();
    if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      return showToast('Enter a valid backup email address.', 'error');
    }
    setEmailBusy(true);
    try {
      const r = await api.post('/api/v1/auth/resource/security/email/send', { email: target });
      if (!r.data?.success) return showToast(r.data?.message || 'Failed to send verification code.', 'error');
      setEmailInfo((prev) => ({ ...prev, backupEmailPending: target }));
      setNewBackupEmail('');
      setOtpCode('');
      showToast(r.data.message || `Verification code sent to ${target}.`, 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to send verification code.', 'error');
    } finally {
      setEmailBusy(false);
    }
  };

  const resendBackupOtp = async () => {
    setEmailBusy(true);
    try {
      const r = await api.post('/api/v1/auth/resource/security/email/resend');
      if (!r.data?.success) return showToast(r.data?.message || 'Failed to resend code.', 'error');
      showToast(r.data.message || 'Verification code resent.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to resend code.', 'error');
    } finally {
      setEmailBusy(false);
    }
  };

  const verifyBackupOtp = async (e) => {
    e.preventDefault();
    if (!otpCode.trim()) return showToast('Enter the 6-digit verification code.', 'error');
    setEmailBusy(true);
    try {
      const r = await api.post('/api/v1/auth/resource/security/email/verify', { code: otpCode.trim() });
      if (!r.data?.success) return showToast(r.data?.message || 'Invalid verification code.', 'error');
      setEmailInfo((prev) => ({
        ...prev,
        backupEmail: r.data.backupEmail,
        backupEmailVerified: true,
        backupEmailPending: null,
      }));
      setOtpCode('');
      await hydrate();
      showToast('Backup email verified.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Verification failed.', 'error');
    } finally {
      setEmailBusy(false);
    }
  };

  const removeBackupEmail = async () => {
    setEmailBusy(true);
    try {
      await api.delete('/api/v1/auth/resource/security/email');
      setEmailInfo((prev) => ({ ...prev, backupEmail: null, backupEmailVerified: false, backupEmailPending: null }));
      setOtpCode('');
      await hydrate();
      showToast('Backup email removed.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to remove backup email.', 'error');
    } finally {
      setEmailBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      return showToast('Enter your current and new password.', 'error');
    }
    if (pwdForm.newPassword.length < 8) {
      return showToast('New password must be at least 8 characters.', 'error');
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return showToast('New passwords do not match.', 'error');
    }
    setPwdBusy(true);
    try {
      const r = await api.post('/api/v1/auth/resource/security/password/change', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      if (!r.data?.success) return showToast(r.data?.message || 'Failed to update password.', 'error');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update password.', 'error');
    } finally {
      setPwdBusy(false);
    }
  };

  const displayName = `${form.firstName} ${form.lastName}`.trim() || form.email || 'Account User';
  const todayIso = new Date().toISOString().slice(0, 10);

  if (loading) {
    return (
      <Card>
        <div style={{ padding: 36, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
      </Card>
    );
  }

  return (
    <div className="xp-stack">
      {/* Identity & Avatar Header */}
      <Card>
        <div className="xp-row-between" style={{ flexWrap: 'wrap', gap: 16 }}>
          <div className="xp-row" style={{ gap: 16 }}>
            <Avatar name={displayName} src={form.avatarUrl} size={64} />
            <div>
              <div className="xp-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 18 }}>{displayName}</strong>
                {form.role && <Badge tone="primary">{form.role}</Badge>}
              </div>
              <div className="xp-muted" style={{ fontSize: 13.5, marginTop: 2 }}>{form.email || emailInfo.primaryEmail}</div>
              {form.updatedAt && (
                <div className="xp-muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Last updated: {new Date(form.updatedAt).toLocaleString()}
                </div>
              )}
            </div>
          </div>
          <div className="xp-row" style={{ gap: 8 }}>
            <label style={{ cursor: uploadingAvatar ? 'wait' : 'pointer' }}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                style={{ display: 'none' }}
              />
              <span className="xp-btn xp-btn--secondary xp-btn--sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Upload size={14} /> {uploadingAvatar ? 'Uploading...' : form.avatarUrl ? 'Change Photo' : 'Upload Photo'}
              </span>
            </label>
            {form.avatarUrl && (
              <Button variant="ghost" size="sm" onClick={handleRemoveAvatar} disabled={uploadingAvatar}>
                <Trash2 size={14} /> Remove
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Personal Information Form */}
      <Card title="Personal Information" subtitle="Update your name, contact details, job title, and directory visibility.">
        <form onSubmit={save} className="xp-stack">
          <div className="xp-grid-2">
            <Input
              label="First Name"
              required
              value={form.firstName}
              error={errors.firstName}
              onChange={(e) => {
                setForm({ ...form, firstName: e.target.value });
                if (errors.firstName) setErrors({ ...errors, firstName: '' });
              }}
            />
            <Input label="Last Name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            <Input label="Primary Work Email" value={form.email} disabled hint="Managed by account login credentials." />
            <Input label="Designation" placeholder="e.g. Founder, HR Manager" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            <Input
              label="Mobile"
              placeholder="e.g. +65 9123 4567"
              value={form.mobile}
              error={errors.mobile}
              onChange={(e) => {
                setForm({ ...form, mobile: e.target.value });
                if (errors.mobile) setErrors({ ...errors, mobile: '' });
              }}
            />
            <Input label="Nationality" placeholder="e.g. Singapore" value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
            <Input
              label="Date of Birth"
              type="date"
              max={todayIso}
              value={form.dateOfBirth}
              error={errors.dateOfBirth}
              onChange={(e) => {
                setForm({ ...form, dateOfBirth: e.target.value });
                if (errors.dateOfBirth) setErrors({ ...errors, dateOfBirth: '' });
              }}
            />
            <Select
              label="Gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              options={[
                { value: '', label: 'Prefer not to specify' },
                { value: 'Male', label: 'Male' },
                { value: 'Female', label: 'Female' },
                { value: 'Non-binary', label: 'Non-binary' },
                { value: 'Prefer not to say', label: 'Prefer not to say' },
              ]}
            />
          </div>

          <div className="xp-row-between" style={{ padding: '10px 14px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e5e7eb' }}>
            <div>
              <strong style={{ fontSize: 13.5, display: 'block' }}>Visible in Company Directory</strong>
              <span className="xp-muted" style={{ fontSize: 12 }}>
                {form.isAdmin
                  ? 'Allow colleagues in your organization to see your profile card and designation.'
                  : 'Managed by your company Administrator.'}
              </span>
            </div>
            <label className="xp-switch">
              <input
                type="checkbox"
                checked={Boolean(form.isPublicProfile)}
                disabled={!form.isAdmin}
                onChange={(e) => setForm({ ...form, isPublicProfile: e.target.checked })}
              />
              <span />
            </label>
          </div>

          <div>
            <Button type="submit" loading={saving}>Save Profile</Button>
          </div>
        </form>
      </Card>

      {/* Backup / Recovery Email Flow */}
      <Card
        title="Backup & Recovery Email"
        subtitle="Add a verified secondary email for account recovery and critical alerts."
      >
        <div className="xp-stack" style={{ gap: 12 }}>
          {emailInfo.backupEmail && (
            <div className="xp-row-between" style={{ padding: 12, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', flexWrap: 'wrap', gap: 10 }}>
              <div className="xp-row" style={{ gap: 8 }}>
                <CheckCircle2 size={16} color="#059669" />
                <strong style={{ fontSize: 13.5 }}>{emailInfo.backupEmail}</strong>
                {emailInfo.backupEmailVerified && <Badge tone="success">Verified</Badge>}
              </div>
              <Button variant="ghost" size="sm" onClick={removeBackupEmail} disabled={emailBusy}>
                <Trash2 size={14} /> Remove
              </Button>
            </div>
          )}

          {emailInfo.backupEmailPending ? (
            <form onSubmit={verifyBackupOtp} className="xp-stack" style={{ gap: 10, padding: 14, borderRadius: 12, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: 13.5 }}>
                Verification pending for <strong>{emailInfo.backupEmailPending}</strong>. Enter the 6-digit code sent to that inbox.
              </div>
              <div className="xp-row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
                <div style={{ width: 200 }}>
                  <Input
                    label="6-Digit OTP Code"
                    placeholder="123456"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
                <Button type="submit" size="sm" loading={emailBusy}>Verify</Button>
                <Button type="button" variant="secondary" size="sm" onClick={resendBackupOtp} disabled={emailBusy}>Resend</Button>
                <Button type="button" variant="ghost" size="sm" onClick={removeBackupEmail} disabled={emailBusy}>Cancel</Button>
              </div>
            </form>
          ) : (
            <form onSubmit={sendBackupOtp} className="xp-row" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
              <div style={{ flex: '1 1 260px' }}>
                <Input
                  label={emailInfo.backupEmail ? 'Replace Backup Email' : 'Backup Email Address'}
                  type="email"
                  icon={Mail}
                  placeholder="recovery@example.com"
                  value={newBackupEmail}
                  onChange={(e) => setNewBackupEmail(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary" loading={emailBusy}>Send Verification Code</Button>
            </form>
          )}
        </div>
      </Card>

      {/* Change Password Flow */}
      <Card
        title="Change Password"
        subtitle="Update your sign-in password. Must be at least 8 characters."
      >
        <form onSubmit={changePassword} className="xp-stack">
          <div className="xp-grid-3">
            <Input
              label="Current Password"
              type="password"
              icon={Lock}
              required
              autoComplete="current-password"
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
            />
            <Input
              label="New Password"
              type="password"
              icon={Lock}
              required
              minLength={8}
              autoComplete="new-password"
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              icon={Lock}
              required
              minLength={8}
              autoComplete="new-password"
              value={pwdForm.confirmPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
            />
          </div>
          <div>
            <Button type="submit" variant="secondary" loading={pwdBusy}>Update Password</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function CompanySettings() {
  const { showToast, hydrate, user } = useAuth();
  const canEditCompany = Boolean(user?.isSuperAdmin);
  const [form, setForm] = useState({ name: '', legalName: '', sector: '', mobile: '', employeeCount: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/api/v1/hrms/settings/company').then((r) => {
      if (r.data?.company) setForm((prev) => ({ ...prev, ...r.data.company }));
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    if (!canEditCompany) {
      return showToast('Only a Super Admin can edit the company profile.', 'error');
    }
    setSaving(true);
    try {
      const res = await api.put('/api/v1/hrms/settings/company', form);
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to update company.', 'error');
      await hydrate();
      showToast('Company profile updated.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update company.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Company Profile" subtitle="Organization details shown across your workspace.">
      <form onSubmit={save} className="xp-stack">
        {!canEditCompany && (
          <div style={{ padding: '10px 14px', borderRadius: 10, background: '#fef3c7', color: '#92400e', fontSize: 13 }}>
            Only a <strong>Super Admin</strong> can edit the company profile.
          </div>
        )}
        <div className="xp-grid-2">
          <Input label="Company Name" disabled={!canEditCompany} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Legal Name" disabled={!canEditCompany} value={form.legalName || ''} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
          <Input label="Sector" disabled={!canEditCompany} value={form.sector || ''} onChange={(e) => setForm({ ...form, sector: e.target.value })} />
          <Input label="Phone" disabled={!canEditCompany} value={form.mobile || ''} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          <Input label="Employee Count" disabled={!canEditCompany} value={form.employeeCount || ''} onChange={(e) => setForm({ ...form, employeeCount: e.target.value })} />
        </div>
        {canEditCompany && (
          <div><Button type="submit" loading={saving}>Save Company</Button></div>
        )}
      </form>
    </Card>
  );
}

function LocationsSettings() {
  const { showToast } = useAuth();
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({ name: '', address: '', city: '', country: 'Singapore', latitude: '1.352100', longitude: '103.819800', isHq: false });
  const [formErrors, setFormErrors] = useState({});
  const [editing, setEditing] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const load = () => api.get('/api/v1/hrms/settings/locations').then((r) => setLocations(r.data?.locations || []));
  useEffect(() => { load(); }, []);

  const handleCoordPaste = (target, setter, errorSetter) => (kind) => (e) => {
    const text = e.clipboardData?.getData('text') || '';
    const pair = parseCoordinatePair(text);
    if (pair) {
      e.preventDefault();
      setter((prev) => ({ ...prev, latitude: pair.latitude, longitude: pair.longitude }));
      errorSetter((prev) => ({ ...prev, latitude: '', longitude: '' }));
      showToast('Formatted and filled latitude & longitude.', 'success');
      return;
    }
    const single = parseSingleCoordinate(text, kind);
    if (single !== null) {
      e.preventDefault();
      setter((prev) => ({ ...prev, [kind]: single }));
      errorSetter((prev) => ({ ...prev, [kind]: '' }));
      return;
    }
    e.preventDefault();
    const cleaned = sanitizeCoordinateInput(text);
    if (cleaned) {
      setter((prev) => ({ ...prev, [kind]: cleaned }));
      errorSetter((prev) => ({ ...prev, [kind]: '' }));
    } else {
      showToast('Only decimal coordinates are allowed (e.g. 1.352100, 103.819800).', 'error');
    }
  };

  const add = async (e) => {
    e.preventDefault();
    const latVal = form.latitude ? formatCoordinate(form.latitude) : '';
    const lngVal = form.longitude ? formatCoordinate(form.longitude) : '';
    const latErr = validateLatitude(latVal);
    const lngErr = validateLongitude(lngVal);
    if (latErr || lngErr) {
      setFormErrors({ latitude: latErr, longitude: lngErr });
      return showToast(latErr || lngErr, 'error');
    }
    setFormErrors({});
    const payload = { ...form, latitude: latVal, longitude: lngVal };
    const res = await api.post('/api/v1/hrms/settings/locations', payload);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to add location.', 'error');
    showToast('Location added.', 'success');
    setForm({ name: '', address: '', city: '', country: 'Singapore', latitude: '1.352100', longitude: '103.819800', isHq: false });
    load();
  };

  const openEdit = (loc) => {
    setEditErrors({});
    setEditing({
      id: loc.id,
      name: loc.name || '',
      address: loc.address || '',
      city: loc.city || '',
      country: loc.country || 'Singapore',
      latitude: loc.latitude != null ? formatCoordinate(loc.latitude) : '',
      longitude: loc.longitude != null ? formatCoordinate(loc.longitude) : '',
      isHq: Boolean(loc.isHq),
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    const latVal = editing.latitude ? formatCoordinate(editing.latitude) : '';
    const lngVal = editing.longitude ? formatCoordinate(editing.longitude) : '';
    const latErr = validateLatitude(latVal);
    const lngErr = validateLongitude(lngVal);
    if (latErr || lngErr) {
      setEditErrors({ latitude: latErr, longitude: lngErr });
      return showToast(latErr || lngErr, 'error');
    }
    setEditErrors({});
    setSavingEdit(true);
    try {
      const res = await api.put(`/api/v1/hrms/settings/locations/${editing.id}`, {
        name: editing.name,
        address: editing.address,
        city: editing.city,
        country: editing.country,
        latitude: latVal,
        longitude: lngVal,
        isHq: editing.isHq,
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to update location.', 'error');
      showToast('Site location & coordinates updated.', 'success');
      setEditing(null);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update location.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const onFormPaste = handleCoordPaste(form, setForm, setFormErrors);
  const onEditPaste = handleCoordPaste(editing, setEditing, setEditErrors);
  const isSgForm = (form.country || '').trim().toLowerCase() === 'singapore';
  const isSgEdit = Boolean(editing && (editing.country || '').trim().toLowerCase() === 'singapore');
  const formOutsideSg =
    isSgForm &&
    form.latitude &&
    form.longitude &&
    !validateLatitude(form.latitude) &&
    !validateLongitude(form.longitude) &&
    !isSingaporeCoord(form.latitude, form.longitude);
  const editOutsideSg =
    isSgEdit &&
    editing.latitude &&
    editing.longitude &&
    !validateLatitude(editing.latitude) &&
    !validateLongitude(editing.longitude) &&
    !isSingaporeCoord(editing.latitude, editing.longitude);

  return (
    <div className="xp-stack">
      <Card title="Add Location">
        <form onSubmit={add} className="xp-stack">
          <div className="xp-grid-2">
            <Input label="Location Name" placeholder="Main Office" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Address" placeholder={isSgForm ? 'e.g. 900 S Woodlands Way, Singapore 730900' : 'Street address'} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Input
              label={isSgForm ? 'Area / Estate (Optional)' : 'City'}
              placeholder={isSgForm ? 'e.g. Woodlands, Tampines, Kaki Bukit' : 'City'}
              hint={isSgForm ? 'Singapore is a city-state (no city required). Enter an estate/area or leave blank.' : undefined}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            <Input
              label="Latitude"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="1.352100"
              hint="Decimal only (e.g. 1.352100). Paste lat, lng to fill both."
              error={formErrors.latitude}
              value={form.latitude}
              onKeyDown={handleCoordinateKeyDown}
              onPaste={onFormPaste('latitude')}
              onChange={(e) => {
                setForm({ ...form, latitude: sanitizeCoordinateInput(e.target.value) });
                if (formErrors.latitude) setFormErrors({ ...formErrors, latitude: '' });
              }}
              onBlur={() => {
                const formatted = formatCoordinate(form.latitude);
                setForm((prev) => ({ ...prev, latitude: formatted }));
                setFormErrors((prev) => ({ ...prev, latitude: validateLatitude(formatted) }));
              }}
            />
            <Input
              label="Longitude"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="103.819800"
              hint="Decimal only (e.g. 103.819800) — no letters or ° symbols."
              error={formErrors.longitude}
              value={form.longitude}
              onKeyDown={handleCoordinateKeyDown}
              onPaste={onFormPaste('longitude')}
              onChange={(e) => {
                setForm({ ...form, longitude: sanitizeCoordinateInput(e.target.value) });
                if (formErrors.longitude) setFormErrors({ ...formErrors, longitude: '' });
              }}
              onBlur={() => {
                const formatted = formatCoordinate(form.longitude);
                setForm((prev) => ({ ...prev, longitude: formatted }));
                setFormErrors((prev) => ({ ...prev, longitude: validateLongitude(formatted) }));
              }}
            />
          </div>
          {formOutsideSg && (
            <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 12px', borderRadius: 8 }}>
              Note: These coordinates appear to be outside Singapore. Please double-check for accurate 25m geofencing.
            </div>
          )}
          <label className="xp-row"><input type="checkbox" checked={form.isHq} onChange={(e) => setForm({ ...form, isHq: e.target.checked })} /><span>Mark as Headquarters</span></label>
          <div><Button type="submit"><Plus size={15} /> Add Location</Button></div>
        </form>
      </Card>
      <Card title="Saved Locations">
        <div className="xp-stack">
          {locations.map((loc) => (
            <div key={loc.id} className="xp-row-between" style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <div className="xp-row"><strong>{loc.name}</strong>{loc.isHq && <Badge tone="primary">HQ</Badge>}</div>
                <div className="xp-muted">{[loc.address, loc.city, loc.country].filter(Boolean).join(', ')}</div>
                <div className="xp-muted" style={{ fontSize: 12, marginTop: 2 }}>
                  Lat: <strong>{loc.latitude != null ? Number(loc.latitude).toFixed(6) : '—'}</strong> · Lng: <strong>{loc.longitude != null ? Number(loc.longitude).toFixed(6) : '—'}</strong>
                </div>
              </div>
              <div className="xp-row" style={{ gap: 4 }}>
                <button type="button" className="xp-icon-btn" style={{ color: '#007aff' }} onClick={() => openEdit(loc)} title="Edit location & coordinates">
                  <Edit3 size={15} />
                </button>
                <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/hrms/settings/locations/${loc.id}`); load(); }} title="Delete location">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
          {locations.length === 0 && <span className="xp-muted">No locations added yet.</span>}
        </div>
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Update Site Location & Coordinates" subtitle={editing?.name || ''}>
        {editing && (
          <form onSubmit={saveEdit} className="xp-stack">
            <div className="xp-grid-2">
              <Input label="Location Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
              <Input label="Address" placeholder={isSgEdit ? 'e.g. 900 S Woodlands Way, Singapore 730900' : 'Street address'} value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} />
              <Input
                label={isSgEdit ? 'Area / Estate (Optional)' : 'City'}
                placeholder={isSgEdit ? 'e.g. Woodlands, Tampines, Kaki Bukit' : 'City'}
                hint={isSgEdit ? 'Singapore is a city-state (no city required).' : undefined}
                value={editing.city}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
              />
              <Input label="Country" value={editing.country} onChange={(e) => setEditing({ ...editing, country: e.target.value })} />
              <Input
                label="Latitude (-90 to 90)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="1.352100"
                hint="Decimal only. Paste lat, lng to fill both."
                error={editErrors.latitude}
                value={editing.latitude}
                onKeyDown={handleCoordinateKeyDown}
                onPaste={onEditPaste('latitude')}
                onChange={(e) => {
                  setEditing({ ...editing, latitude: sanitizeCoordinateInput(e.target.value) });
                  if (editErrors.latitude) setEditErrors({ ...editErrors, latitude: '' });
                }}
                onBlur={() => {
                  const formatted = formatCoordinate(editing.latitude);
                  setEditing((prev) => (prev ? { ...prev, latitude: formatted } : prev));
                  setEditErrors((prev) => ({ ...prev, latitude: validateLatitude(formatted) }));
                }}
              />
              <Input
                label="Longitude (-180 to 180)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="103.819800"
                hint="Decimal only — no letters or ° symbols."
                error={editErrors.longitude}
                value={editing.longitude}
                onKeyDown={handleCoordinateKeyDown}
                onPaste={onEditPaste('longitude')}
                onChange={(e) => {
                  setEditing({ ...editing, longitude: sanitizeCoordinateInput(e.target.value) });
                  if (editErrors.longitude) setEditErrors({ ...editErrors, longitude: '' });
                }}
                onBlur={() => {
                  const formatted = formatCoordinate(editing.longitude);
                  setEditing((prev) => (prev ? { ...prev, longitude: formatted } : prev));
                  setEditErrors((prev) => ({ ...prev, longitude: validateLongitude(formatted) }));
                }}
              />
            </div>
            {editOutsideSg && (
              <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 12px', borderRadius: 8 }}>
                Note: These coordinates appear to be outside Singapore. Please double-check for accurate 25m geofencing.
              </div>
            )}
            <label className="xp-row"><input type="checkbox" checked={editing.isHq} onChange={(e) => setEditing({ ...editing, isHq: e.target.checked })} /><span>Mark as Headquarters</span></label>
            <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={savingEdit}>Save Coordinates</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function SecuritySettings() {
  const { showToast } = useAuth();
  const [factors, setFactors] = useState([]);
  const [passkeys, setPasskeys] = useState([]);
  const [enrollData, setEnrollData] = useState(null);
  const [code, setCode] = useState('');

  const load = async () => {
    const [tRes, pRes] = await Promise.all([
      api.get('/api/v1/auth/resource/totp/factors').catch(() => ({ data: { factors: [] } })),
      api.get('/api/v1/auth/resource/passkeys').catch(() => ({ data: { passkeys: [] } })),
    ]);
    setFactors(tRes.data?.factors || []);
    setPasskeys(pRes.data?.passkeys || []);
  };
  useEffect(() => { load(); }, []);

  const startTotp = async () => {
    const res = await api.post('/api/v1/auth/resource/totp/enroll', { friendlyName: 'Authenticator App' });
    if (res.data?.success) setEnrollData(res.data);
  };

  const verifyEnroll = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/auth/resource/totp/enroll/verify', { factorId: enrollData.factorId, code });
    if (!res.data?.success) return showToast(res.data?.message || 'Invalid code.', 'error');
    showToast('Authenticator enabled!', 'success');
    setEnrollData(null);
    setCode('');
    load();
  };

  const addPasskey = async () => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      return showToast('Passkeys are not supported in this browser.', 'error');
    }
    try {
      const optRes = await api.post('/api/v1/auth/resource/passkeys/registration/options');
      if (!optRes.data?.success) throw new Error(optRes.data?.message || 'Unable to start passkey setup.');
      const cred = await startRegistration({ optionsJSON: optRes.data.options });
      const verRes = await api.post('/api/v1/auth/resource/passkeys/registration/verify', {
        name: `${navigator.platform || 'Device'} Passkey`,
        credential: cred,
      });
      if (!verRes.data?.success) throw new Error(verRes.data?.message || 'Passkey verification failed.');
      showToast('Passkey registered successfully!', 'success');
      load();
    } catch (err) {
      showToast(formatPasskeyError(err, 'register'), 'error');
    }
  };

  return (
    <div className="xp-stack">
      <Card title="Authenticator App (TOTP)" subtitle="Use Google Authenticator, Authy, or 1Password." action={<Button size="sm" onClick={startTotp}><KeyRound size={14} /> Add Authenticator</Button>}>
        <div className="xp-stack">
          {factors.map((f) => (
            <div key={f.id} className="xp-row-between">
              <div><strong>{f.friendlyName}</strong><div className="xp-muted">Active</div></div>
              <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/auth/resource/totp/factors/${f.id}`); load(); }}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {factors.length === 0 && <span className="xp-muted">No authenticator apps enrolled yet.</span>}
        </div>
      </Card>

      <Card title="Passkeys (WebAuthn)" subtitle="Passwordless biometric sign-in." action={<Button size="sm" onClick={addPasskey}><Fingerprint size={14} /> Register Passkey</Button>}>
        <div className="xp-stack">
          {passkeys.map((p) => (
            <div key={p.id} className="xp-row-between">
              <div><strong>{p.name}</strong><div className="xp-muted">{p.deviceType}</div></div>
              <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/auth/resource/passkeys/${p.id}`); load(); }}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {passkeys.length === 0 && <span className="xp-muted">No passkeys registered yet.</span>}
        </div>
      </Card>

      <Modal open={Boolean(enrollData)} onClose={() => setEnrollData(null)} title="Scan QR Code">
        {enrollData && (
          <form onSubmit={verifyEnroll} className="xp-stack" style={{ alignItems: 'center' }}>
            <img src={enrollData.qrCode} alt="QR Code" style={{ width: 200, height: 200 }} />
            <code style={{ fontSize: 12, background: '#f3f4f6', padding: '6px 10px', borderRadius: 8 }}>{enrollData.secret}</code>
            <Input label="Enter 6-Digit Code" value={code} onChange={(e) => setCode(e.target.value)} required />
            <Button type="submit" fullWidth>Verify & Enable</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}

function SessionsSettings() {
  const { showToast } = useAuth();
  const [sessions, setSessions] = useState([]);
  const load = () => api.post('/api/v1/auth/resource/sessions/sync', {}).then((r) => setSessions(r.data?.sessions || []));
  useEffect(() => { load(); }, []);

  return (
    <Card
      title="Active Sessions & Devices"
      subtitle="Manage where you are signed in."
      action={<Button variant="secondary" size="sm" onClick={async () => { await api.post('/api/v1/auth/resource/sessions/revoke-others'); showToast('Signed out other devices.', 'success'); load(); }}>Sign out others</Button>}
    >
      <div className="xp-stack">
        {sessions.map((s) => (
          <div key={s.id} className="xp-row-between" style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
            <div>
              <div className="xp-row"><strong>{s.browser} on {s.os}</strong>{s.isCurrent && <Badge tone="success">Current</Badge>}</div>
              <div className="xp-muted">{s.deviceType} · {s.ipAddress} · Last active {new Date(s.lastActive).toLocaleString()}</div>
            </div>
            {!s.isCurrent && (
              <Button variant="danger" size="sm" onClick={async () => { await api.delete(`/api/v1/auth/resource/sessions/${s.id}`); load(); }}>Revoke</Button>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function NotificationPrefs() {
  const { showToast } = useAuth();
  const [prefs, setPrefs] = useState({});
  useEffect(() => {
    api.get('/api/v1/hrms/notifications/preferences').then((r) => setPrefs(r.data?.preferences || {}));
  }, []);

  const toggle = async (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await api.put('/api/v1/hrms/notifications/preferences', { preferences: next });
    showToast('Preferences saved.', 'success');
  };

  return (
    <Card title="In-App Notification Preferences" subtitle="Choose which alerts appear in your workspace.">
      <div className="xp-stack">
        {Object.entries(prefs).map(([k, v]) => (
          <div key={k} className="xp-row-between" style={{ padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ textTransform: 'capitalize' }}>{k.replace(/([A-Z])/g, ' $1')}</span>
            <label className="xp-switch">
              <input type="checkbox" checked={Boolean(v)} onChange={() => toggle(k)} />
              <span />
            </label>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const links = [
    { to: '/dashboard/settings/account/personal', label: 'Personal Info', icon: User },
    { to: '/dashboard/settings/company/profile', label: 'Company Profile', icon: Building2 },
    { to: '/dashboard/settings/company/locations', label: 'Locations', icon: MapPin },
    { to: '/dashboard/settings/security/2fa', label: '2FA & Passkeys', icon: ShieldCheck },
    { to: '/dashboard/settings/security/sessions', label: 'Active Sessions', icon: Laptop },
    { to: '/dashboard/settings/notifications/in-app', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Settings</h1>
          <p>Manage your account, organization profile, locations, and security.</p>
        </div>
      </div>

      <div className="xp-settings-shell">
        <aside className="xp-settings-nav">
          <div className="xp-nav-group" style={{ marginBottom: 0 }}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `xp-nav-item ${isActive ? 'xp-nav-item--active' : ''}`}>
                <l.icon size={16} />
                <span>{l.label}</span>
              </NavLink>
            ))}
          </div>
        </aside>
        <div>
          <Routes>
            <Route index element={<Navigate to="account/personal" replace />} />
            <Route path="account/personal" element={<PersonalSettings />} />
            <Route path="company/profile" element={<CompanySettings />} />
            <Route path="company/locations" element={<LocationsSettings />} />
            <Route path="security/2fa/*" element={<SecuritySettings />} />
            <Route path="security/sessions" element={<SessionsSettings />} />
            <Route path="notifications/*" element={<NotificationPrefs />} />
            <Route path="*" element={<PersonalSettings />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
