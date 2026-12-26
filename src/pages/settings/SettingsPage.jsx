import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { startRegistration } from '@simplewebauthn/browser';
import { User, Building2, MapPin, ShieldCheck, Bell, KeyRound, Fingerprint, Laptop, Plus, Trash2, Edit3 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Input, Badge, Modal } from '../../components/ui/UIKit.jsx';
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
  const { showToast, hydrate } = useAuth();
  const [form, setForm] = useState({ firstName: '', lastName: '', designation: '', nationality: '', mobile: '', dateOfBirth: '', gender: '' });

  useEffect(() => {
    api.get('/api/v1/hrms/settings/profile').then((r) => {
      if (r.data?.profile) setForm((prev) => ({ ...prev, ...r.data.profile }));
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    await api.put('/api/v1/hrms/settings/profile', form);
    await hydrate();
    showToast('Profile saved.', 'success');
  };

  return (
    <Card title="Personal Information" subtitle="Update your name, contact details, and job title.">
      <form onSubmit={save} className="xp-stack">
        <div className="xp-grid-2">
          <Input label="First Name" value={form.firstName || ''} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          <Input label="Last Name" value={form.lastName || ''} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          <Input label="Designation" value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          <Input label="Mobile" value={form.mobile || ''} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          <Input label="Nationality" value={form.nationality || ''} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
          <Input label="Date of Birth" type="date" value={form.dateOfBirth || ''} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
        </div>
        <div><Button type="submit">Save Profile</Button></div>
      </form>
    </Card>
  );
}

function CompanySettings() {
  const { showToast, hydrate } = useAuth();
  const [form, setForm] = useState({ name: '', legalName: '', sector: '', mobile: '', employeeCount: '' });

  useEffect(() => {
    api.get('/api/v1/hrms/settings/company').then((r) => {
      if (r.data?.company) setForm((prev) => ({ ...prev, ...r.data.company }));
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const res = await api.put('/api/v1/hrms/settings/company', form);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to update company.', 'error');
    await hydrate();
    showToast('Company profile updated.', 'success');
  };

  return (
    <Card title="Company Profile" subtitle="Organization details shown across your workspace.">
      <form onSubmit={save} className="xp-stack">
        <div className="xp-grid-2">
          <Input label="Company Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Legal Name" value={form.legalName || ''} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
          <Input label="Sector" value={form.sector || ''} onChange={(e) => setForm({ ...form, sector: e.target.value })} />
          <Input label="Phone" value={form.mobile || ''} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          <Input label="Employee Count" value={form.employeeCount || ''} onChange={(e) => setForm({ ...form, employeeCount: e.target.value })} />
        </div>
        <div><Button type="submit">Save Company</Button></div>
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
