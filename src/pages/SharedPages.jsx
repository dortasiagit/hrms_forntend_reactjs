import React, { useEffect, useState } from 'react';
import { MapPin, Construction, Smartphone, Edit3 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Modal, EmptyState } from '../components/ui/UIKit.jsx';
import {
  sanitizeCoordinateInput,
  handleCoordinateKeyDown,
  formatCoordinate,
  parseCoordinatePair,
  parseSingleCoordinate,
  validateLatitude,
  validateLongitude,
  isSingaporeCoord,
} from '../utils/coordinates.js';

export function SitesPage() {
  const { user, showToast } = useAuth();
  const [sites, setSites] = useState([]);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = () => api.get('/api/v1/hrms/sites').then((r) => setSites(r.data?.sites || []));
  useEffect(() => { load(); }, []);

  const handleCoordPaste = (kind) => (e) => {
    const text = e.clipboardData?.getData('text') || '';
    const pair = parseCoordinatePair(text);
    if (pair) {
      e.preventDefault();
      setEditing((prev) => (prev ? { ...prev, latitude: pair.latitude, longitude: pair.longitude } : prev));
      setErrors((prev) => ({ ...prev, latitude: '', longitude: '' }));
      showToast('Formatted and filled latitude & longitude.', 'success');
      return;
    }
    const single = parseSingleCoordinate(text, kind);
    if (single !== null) {
      e.preventDefault();
      setEditing((prev) => (prev ? { ...prev, [kind]: single } : prev));
      setErrors((prev) => ({ ...prev, [kind]: '' }));
      return;
    }
    e.preventDefault();
    const cleaned = sanitizeCoordinateInput(text);
    if (cleaned) {
      setEditing((prev) => (prev ? { ...prev, [kind]: cleaned } : prev));
      setErrors((prev) => ({ ...prev, [kind]: '' }));
    } else {
      showToast('Only decimal coordinates are allowed (e.g. 1.352100, 103.819800).', 'error');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!editing) return;
    const latVal = formatCoordinate(editing.latitude);
    const lngVal = formatCoordinate(editing.longitude);
    const latErr = validateLatitude(latVal, { required: true });
    const lngErr = validateLongitude(lngVal, { required: true });
    if (latErr || lngErr) {
      setErrors({ latitude: latErr, longitude: lngErr });
      return showToast(latErr || lngErr, 'error');
    }
    setErrors({});
    setSaving(true);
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
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to update site.', 'error');
      showToast('Site coordinates updated.', 'success');
      setEditing(null);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update site.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isSgEdit = Boolean(editing && (editing.country || '').trim().toLowerCase() === 'singapore');
  const outsideSg =
    isSgEdit &&
    editing.latitude &&
    editing.longitude &&
    !validateLatitude(editing.latitude) &&
    !validateLongitude(editing.longitude) &&
    !isSingaporeCoord(editing.latitude, editing.longitude);

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Sites</h1>
          <p>All configured office and work site locations.</p>
        </div>
      </div>
      <div className="xp-grid-3">
        {sites.map((s) => (
          <Card key={s.id}>
            <div className="xp-row-between">
              <div className="xp-kpi-icon"><MapPin size={20} /></div>
              <div className="xp-row" style={{ gap: 6 }}>
                {s.isHq && <Badge tone="primary">HQ</Badge>}
                {user?.isAdmin && (
                  <button
                    type="button"
                    className="xp-icon-btn"
                    style={{ color: '#007aff' }}
                    title="Update coordinates"
                    onClick={() => {
                      setErrors({});
                      setEditing({
                        id: s.id,
                        name: s.name || '',
                        address: s.address || '',
                        city: s.city || '',
                        country: s.country || 'Singapore',
                        latitude: s.latitude != null ? formatCoordinate(s.latitude) : '',
                        longitude: s.longitude != null ? formatCoordinate(s.longitude) : '',
                        isHq: Boolean(s.isHq),
                      });
                    }}
                  >
                    <Edit3 size={15} />
                  </button>
                )}
              </div>
            </div>
            <h3 style={{ margin: '12px 0 4px' }}>{s.name}</h3>
            <p className="xp-muted" style={{ margin: 0 }}>{[s.address, s.city, s.country].filter(Boolean).join(', ')}</p>
            <p className="xp-muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
              Lat: <strong>{s.latitude != null ? Number(s.latitude).toFixed(6) : '—'}</strong> · Lng: <strong>{s.longitude != null ? Number(s.longitude).toFixed(6) : '—'}</strong>
            </p>
          </Card>
        ))}
        {sites.length === 0 && (
          <Card><EmptyState icon={MapPin} title="No sites configured" description="Add company locations in Settings → Locations." /></Card>
        )}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Update Site Coordinates" subtitle={editing?.name || ''}>
        {editing && (
          <form onSubmit={save} className="xp-stack">
            <Input label="Site Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            <div className="xp-grid-2">
              <Input
                label="Latitude (-90 to 90)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="1.352100"
                hint="Decimal only. Paste lat, lng to fill both."
                error={errors.latitude}
                value={editing.latitude}
                onKeyDown={handleCoordinateKeyDown}
                onPaste={handleCoordPaste('latitude')}
                onChange={(e) => {
                  setEditing({ ...editing, latitude: sanitizeCoordinateInput(e.target.value) });
                  if (errors.latitude) setErrors({ ...errors, latitude: '' });
                }}
                onBlur={() => {
                  const formatted = formatCoordinate(editing.latitude);
                  setEditing((prev) => (prev ? { ...prev, latitude: formatted } : prev));
                  setErrors((prev) => ({ ...prev, latitude: validateLatitude(formatted, { required: true }) }));
                }}
                required
              />
              <Input
                label="Longitude (-180 to 180)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="103.819800"
                hint="Decimal only — no letters or ° symbols."
                error={errors.longitude}
                value={editing.longitude}
                onKeyDown={handleCoordinateKeyDown}
                onPaste={handleCoordPaste('longitude')}
                onChange={(e) => {
                  setEditing({ ...editing, longitude: sanitizeCoordinateInput(e.target.value) });
                  if (errors.longitude) setErrors({ ...errors, longitude: '' });
                }}
                onBlur={() => {
                  const formatted = formatCoordinate(editing.longitude);
                  setEditing((prev) => (prev ? { ...prev, longitude: formatted } : prev));
                  setErrors((prev) => ({ ...prev, longitude: validateLongitude(formatted, { required: true }) }));
                }}
                required
              />
            </div>
            {outsideSg && (
              <div style={{ fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 12px', borderRadius: 8 }}>
                Note: These coordinates appear to be outside Singapore. Please double-check for accurate 25m geofencing.
              </div>
            )}
            <div className="xp-grid-2">
              <Input label="Address" placeholder={isSgEdit ? 'e.g. 900 S Woodlands Way, Singapore 730900' : 'Street address'} value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} />
              <Input
                label={isSgEdit ? 'Area / Estate (Optional)' : 'City'}
                placeholder={isSgEdit ? 'e.g. Woodlands, Tampines, Kaki Bukit' : 'City'}
                hint={isSgEdit ? 'Singapore is a city-state (no city required).' : undefined}
                value={editing.city}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
              />
            </div>
            <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>Update Site</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function MobilePhonePage() {
  const { showToast } = useAuth();
  const [code, setCode] = useState('');
  const [deviceName, setDeviceName] = useState('My Phone');
  const [paired, setPaired] = useState(Boolean(localStorage.getItem('xentra_mobile_device_token')));
  const [requests, setRequests] = useState([]);

  const token = localStorage.getItem('xentra_mobile_device_token') || '';

  const pair = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/auth/authentication/mobile/pair', { code, deviceName });
    if (!res.data?.success) return showToast(res.data?.message || 'Pairing failed.', 'error');
    localStorage.setItem('xentra_mobile_device_token', res.data.deviceToken);
    setPaired(true);
    showToast('Device paired!', 'success');
  };

  useEffect(() => {
    if (!paired || !token) return;
    const poll = () => {
      api.get('/api/v1/auth/authentication/mobile/requests', { headers: { 'X-Device-Token': token } })
        .then((r) => setRequests(r.data?.requests || []))
        .catch(() => {});
    };
    poll();
    const id = setInterval(poll, 3000);
    return () => clearInterval(id);
  }, [paired, token]);

  const act = async (reqId, action) => {
    await api.post(`/api/v1/auth/authentication/mobile/requests/${reqId}/${action}`, {}, { headers: { 'X-Device-Token': token } });
    showToast(`Sign-in ${action}d.`, 'success');
    setRequests((prev) => prev.filter((r) => r.id !== reqId));
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--bg-page)' }}>
      <Card className="xp-stack" title="Xentra People Mobile" subtitle="Pair this phone to approve sign-ins." action={<Smartphone size={20} color="#007aff" />}>
        {!paired ? (
          <form onSubmit={pair} className="xp-stack" style={{ width: 320 }}>
            <Input label="Pairing Code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} required />
            <Input label="Device Name" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} required />
            <Button type="submit" fullWidth>Link Device</Button>
          </form>
        ) : (
          <div className="xp-stack" style={{ width: 320 }}>
            <Badge tone="success">Device Linked</Badge>
            {requests.length === 0 ? (
              <p className="xp-muted">Waiting for sign-in approval requests…</p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="xp-card xp-stack">
                  <strong>{r.message}</strong>
                  <div className="xp-row">
                    <Button onClick={() => act(r.id, 'approve')}>Approve</Button>
                    <Button variant="danger" onClick={() => act(r.id, 'deny')}>Deny</Button>
                  </div>
                </div>
              ))
            )}
            <Button variant="ghost" size="sm" onClick={() => { localStorage.removeItem('xentra_mobile_device_token'); setPaired(false); }}>Unlink</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export function PlaceholderPage({ title }) {
  return (
    <Card>
      <EmptyState
        icon={Construction}
        title={title}
        description="This module is kept as a placeholder (matching the original Angular app) and is ready for future development."
      />
    </Card>
  );
}
