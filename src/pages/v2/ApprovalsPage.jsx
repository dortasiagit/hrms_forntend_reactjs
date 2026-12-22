import React, { useEffect, useState } from 'react';
import { Check, X, ShieldAlert, FileCheck2, Clock, History } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge } from '../../components/ui/UIKit.jsx';

export default function ApprovalsPage() {
  const { showToast } = useAuth();
  const [tab, setTab] = useState('profile');
  const [profileReqs, setProfileReqs] = useState([]);
  const [resetReqs, setResetReqs] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [audits, setAudits] = useState([]);

  const load = async () => {
    const [pRes, rRes, cRes, aRes] = await Promise.all([
      api.get('/api/v1/hrms/profile-requests').catch(() => ({ data: { requests: [] } })),
      api.get('/api/v1/hrms/lifecycle/reset-requests').catch(() => ({ data: { requests: [] } })),
      api.get('/api/v1/hrms/v2/attendance/corrections').catch(() => ({ data: { corrections: [] } })),
      api.get('/api/v1/hrms/lifecycle/audit-events').catch(() => ({ data: { events: [] } })),
    ]);
    setProfileReqs(pRes.data?.requests || []);
    setResetReqs(rRes.data?.requests || []);
    setCorrections(cRes.data?.corrections || []);
    setAudits(aRes.data?.events || []);
  };

  useEffect(() => { load(); }, []);

  const decideProfile = async (id, decision) => {
    const res = await api.post(`/api/v1/hrms/profile-requests/${id}/decide`, { decision });
    if (res.data?.success) {
      showToast(`Profile change ${decision}.`, 'success');
      load();
    } else showToast(res.data?.message || 'Action failed.', 'error');
  };

  const decideReset = async (id, decision) => {
    const res = await api.post(`/api/v1/hrms/lifecycle/reset-requests/${id}/decide`, { decision });
    if (res.data?.success) {
      const msg = res.data.singleUseResetToken
        ? `Approved! Single-use reset token: ${res.data.singleUseResetToken}`
        : 'Password reset request rejected.';
      showToast(msg, 'success');
      load();
    } else showToast(res.data?.message || 'Action failed.', 'error');
  };

  const decideCorrection = async (id, decision) => {
    const res = await api.post(`/api/v1/hrms/v2/attendance/corrections/${id}/decide`, { decision });
    if (res.data?.success) {
      showToast(`Correction ${decision}.`, 'success');
      load();
    } else showToast(res.data?.message || 'Action failed.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>HR Approvals & Audit</h1>
          <p>Review protected profile edits, password reset requests, attendance corrections, and audit history.</p>
        </div>
      </div>

      <div className="xp-tabs">
        <button type="button" className={`xp-tab ${tab === 'profile' ? 'xp-tab--active' : ''}`} onClick={() => setTab('profile')}>
          <FileCheck2 size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Profile Changes ({profileReqs.filter((r) => r.status === 'pending').length})
        </button>
        <button type="button" className={`xp-tab ${tab === 'resets' ? 'xp-tab--active' : ''}`} onClick={() => setTab('resets')}>
          <ShieldAlert size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Password Resets ({resetReqs.filter((r) => r.status === 'pending').length})
        </button>
        <button type="button" className={`xp-tab ${tab === 'corrections' ? 'xp-tab--active' : ''}`} onClick={() => setTab('corrections')}>
          <Clock size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Attendance Corrections ({corrections.filter((r) => r.status === 'pending').length})
        </button>
        <button type="button" className={`xp-tab ${tab === 'audit' ? 'xp-tab--active' : ''}`} onClick={() => setTab('audit')}>
          <History size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Audit Log
        </button>
      </div>

      {tab === 'profile' && (
        <Card title="Employee Profile Change Requests" subtitle="Old vs. new values are audited; approved changes publish automatically.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Field</th><th>Old Value</th><th>Requested Value</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {profileReqs.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.employee_name || r.employee_id}</strong></td>
                    <td>{r.field_name}</td>
                    <td>{r.old_value || '—'}</td>
                    <td><strong>{r.new_value}</strong></td>
                    <td><Badge tone={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>{r.status}</Badge></td>
                    <td>
                      {r.status === 'pending' && (
                        <div className="xp-row">
                          <Button size="sm" onClick={() => decideProfile(r.id, 'approved')}><Check size={14} /> Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => decideProfile(r.id, 'rejected')}><X size={14} /> Reject</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {profileReqs.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No profile change requests.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'resets' && (
        <Card title="HR-Authorised Password Reset Requests" subtitle="Employees cannot self-reset passwords; HR verifies identity and issues a single-use expiring token.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Email</th><th>Employee ID</th><th>Reason</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
              <tbody>
                {resetReqs.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.email}</strong></td>
                    <td>{r.employeeId || '—'}</td>
                    <td>{r.reason || '—'}</td>
                    <td><Badge tone={r.status === 'approved' || r.status === 'completed' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>{r.status}</Badge></td>
                    <td>{new Date(r.requestedAt).toLocaleString()}</td>
                    <td>
                      {r.status === 'pending' && (
                        <div className="xp-row">
                          <Button size="sm" onClick={() => decideReset(r.id, 'approved')}>Authorize</Button>
                          <Button size="sm" variant="danger" onClick={() => decideReset(r.id, 'rejected')}>Reject</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {resetReqs.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No password reset requests.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'corrections' && (
        <Card title="Attendance Correction Requests" subtitle="Original GPS events stay immutable; approved corrections record adjusted hours separately.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Date</th><th>Requested Hrs</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {corrections.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.employee_name || c.employee_id}</strong></td>
                    <td>{String(c.work_date).slice(0, 10)}</td>
                    <td>{c.requested_hours ?? '—'}</td>
                    <td>{c.reason}</td>
                    <td><Badge tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>{c.status}</Badge></td>
                    <td>
                      {c.status === 'pending' && (
                        <div className="xp-row">
                          <Button size="sm" onClick={() => decideCorrection(c.id, 'approved')}>Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => decideCorrection(c.id, 'rejected')}>Reject</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {corrections.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No correction requests.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'audit' && (
        <Card title="Immutable Audit Trail" subtitle="Append-only log of security, profile, attendance, leave, and payroll actions.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Role</th><th>Reason</th></tr></thead>
              <tbody>
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.createdAt).toLocaleString()}</td>
                    <td><Badge tone="primary">{a.action}</Badge></td>
                    <td>{a.entityType} {a.entityId ? `· ${String(a.entityId).slice(0, 8)}` : ''}</td>
                    <td>{a.actorRole || '—'}</td>
                    <td>{a.reason || '—'}</td>
                  </tr>
                ))}
                {audits.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No audit events recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
