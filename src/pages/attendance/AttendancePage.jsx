import React, { useEffect, useState } from 'react';
import { Clock, MapPin, LogIn, LogOut, Settings } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Modal, Input } from '../../components/ui/UIKit.jsx';

export default function AttendancePage() {
  const { showToast } = useAuth();
  const [overview, setOverview] = useState(null);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [punching, setPunching] = useState(false);
  const [earlyModal, setEarlyModal] = useState(false);
  const [earlyReason, setEarlyReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [ovRes, meRes] = await Promise.all([
        api.get('/api/v1/hrms/attendance/overview'),
        api.get('/api/v1/hrms/attendance/me'),
      ]);
      if (ovRes.data?.success) setOverview(ovRes.data);
      if (meRes.data?.success) setMe(meRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const punchIn = async () => {
    setPunching(true);
    try {
      const res = await api.post('/api/v1/hrms/attendance/punch-in', { siteName: me?.site?.name || 'Headquarters', siteId: me?.site?.id });
      if (!res.data?.success) return showToast(res.data?.message || 'Punch in failed.', 'error');
      showToast('Punched in successfully!', 'success');
      load();
    } finally {
      setPunching(false);
    }
  };

  const punchOut = async (reason = '') => {
    setPunching(true);
    try {
      const res = await api.post('/api/v1/hrms/attendance/punch-out', { earlyReason: reason });
      if (!res.data?.success) return showToast(res.data?.message || 'Punch out failed.', 'error');
      showToast('Punched out successfully!', 'success');
      setEarlyModal(false);
      setEarlyReason('');
      load();
    } finally {
      setPunching(false);
    }
  };

  const hasIn = Boolean(me?.today?.check_in);
  const hasOut = Boolean(me?.today?.check_out);

  return (
    <div className="xp-stack" style={{ gap: 20 }}>
      <div className="xp-page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Attendance</h1>
          <p>Live site presence, punch logs, and shift tracking for {overview?.date || 'today'}.</p>
        </div>
        <div className="xp-row">
          {!hasIn && (
            <Button onClick={punchIn} loading={punching}><LogIn size={15} /> Punch In</Button>
          )}
          {hasIn && !hasOut && (
            <Button variant="danger" onClick={() => setEarlyModal(true)} loading={punching}><LogOut size={15} /> Punch Out</Button>
          )}
          {hasIn && hasOut && (
            <Badge tone="success">Shift Completed</Badge>
          )}
        </div>
      </div>

      <div className="xp-grid-3">
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Present Today</div><div className="xp-kpi-val">{overview?.totalPresent ?? 0}</div></div>
          <div className="xp-kpi-icon"><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Currently Active</div><div className="xp-kpi-val">{overview?.totalActive ?? 0}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><MapPin size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Configured Sites</div><div className="xp-kpi-val">{overview?.sites?.length ?? 0}</div></div>
          <div className="xp-kpi-icon"><Settings size={20} /></div>
        </div>
      </div>

      <Card title="Recent Clocks" subtitle="Newest check-ins and check-outs">
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : (
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Site</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.recentClocks || []).map((c, idx) => (
                  <tr key={idx}>
                    <td><strong>{c.employeeName}</strong><div className="xp-muted" style={{ fontSize: 12 }}>{c.employeeId}</div></td>
                    <td>{c.siteName}</td>
                    <td>{c.checkIn ? new Date(c.checkIn).toLocaleTimeString() : '—'}</td>
                    <td>{c.checkOut ? new Date(c.checkOut).toLocaleTimeString() : '—'}</td>
                    <td>
                      <Badge tone={c.checkOut ? 'neutral' : 'success'}>
                        {c.checkOut ? (c.earlyOut ? 'Early Out' : 'Completed') : 'On Site'}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(!overview?.recentClocks || overview.recentClocks.length === 0) && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>No attendance records yet today. Click &ldquo;Punch In&rdquo; to record your first check-in.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={earlyModal} onClose={() => setEarlyModal(false)} title="Confirm Punch Out" subtitle="Add a note if you are leaving before completing your shift.">
        <div className="xp-stack">
          <Input id="reason" label="Reason (optional)" placeholder="e.g. Medical appointment" value={earlyReason} onChange={(e) => setEarlyReason(e.target.value)} />
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setEarlyModal(false)}>Cancel</Button>
            <Button variant="danger" loading={punching} onClick={() => punchOut(earlyReason)}>Confirm Punch Out</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
