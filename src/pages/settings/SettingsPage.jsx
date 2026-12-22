import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { startRegistration } from '@simplewebauthn/browser';
import { User, Building2, MapPin, ShieldCheck, Bell, KeyRound, Fingerprint, Laptop, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Input, Badge, Modal } from '../../components/ui/UIKit.jsx';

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
  const [form, setForm] = useState({ name: '', address: '', city: '', country: 'Singapore', latitude: '1.3521', longitude: '103.8198', isHq: false });

  const load = () => api.get('/api/v1/hrms/settings/locations').then((r) => setLocations(r.data?.locations || []));
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/hrms/settings/locations', form);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to add location.', 'error');
    showToast('Location added.', 'success');
    setForm({ name: '', address: '', city: '', country: 'Singapore', latitude: '1.3521', longitude: '103.8198', isHq: false });
    load();
  };

  return (
    <div className="xp-stack">
      <Card title="Add Location">
        <form onSubmit={add} className="xp-stack">
          <div className="xp-grid-2">
            <Input label="Location Name" placeholder="Main Office" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Input label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            <Input label="Latitude" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
            <Input label="Longitude" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
          </div>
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
                <div className="xp-muted">{loc.address} {loc.city} {loc.country}</div>
              </div>
              <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/hrms/settings/locations/${loc.id}`); load(); }}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {locations.length === 0 && <span className="xp-muted">No locations added yet.</span>}
        </div>
      </Card>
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
    try {
      const optRes = await api.post('/api/v1/auth/resource/passkeys/registration/options');
      if (!optRes.data?.success) throw new Error(optRes.data?.message);
      const cred = await startRegistration({ optionsJSON: optRes.data.options });
      const verRes = await api.post('/api/v1/auth/resource/passkeys/registration/verify', {
        name: `${navigator.platform || 'Device'} Passkey`,
        credential: cred,
      });
      if (!verRes.data?.success) throw new Error(verRes.data?.message);
      showToast('Passkey registered!', 'success');
      load();
    } catch (err) {
      showToast(err?.message || 'Passkey registration cancelled.', 'error');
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
