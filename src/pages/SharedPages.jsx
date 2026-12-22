import React, { useEffect, useState } from 'react';
import { MapPin, Construction, Smartphone } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, Card, Badge, Input, EmptyState } from '../components/ui/UIKit.jsx';

export function SitesPage() {
  const [sites, setSites] = useState([]);
  useEffect(() => {
    api.get('/api/v1/hrms/sites').then((r) => setSites(r.data?.sites || []));
  }, []);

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
              {s.isHq && <Badge tone="primary">HQ</Badge>}
            </div>
            <h3 style={{ margin: '12px 0 4px' }}>{s.name}</h3>
            <p className="xp-muted" style={{ margin: 0 }}>{s.address || ''} {s.city || ''} {s.country || ''}</p>
          </Card>
        ))}
        {sites.length === 0 && (
          <Card><EmptyState icon={MapPin} title="No sites configured" description="Add company locations in Settings → Locations." /></Card>
        )}
      </div>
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
