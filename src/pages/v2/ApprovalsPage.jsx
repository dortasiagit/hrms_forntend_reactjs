import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Check,
  X,
  ShieldAlert,
  FileCheck2,
  Clock,
  History,
  CalendarOff,
  Receipt,
  ClipboardCheck,
  RefreshCw,
  Copy,
  Search,
  MapPin,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Modal, Input } from '../../components/ui/UIKit.jsx';

const VALID_TABS = ['leave', 'claims', 'timesheets', 'profile', 'resets', 'corrections', 'temp-access', 'audit'];

export default function ApprovalsPage() {
  const { showToast } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = VALID_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'leave';
  const [tab, setTab] = useState(initialTab);
  const [statusFilter, setStatusFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [leaveReqs, setLeaveReqs] = useState([]);
  const [claims, setClaims] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [profileReqs, setProfileReqs] = useState([]);
  const [resetReqs, setResetReqs] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [tempAccess, setTempAccess] = useState([]);
  const [audits, setAudits] = useState([]);

  // Decision Note Modal (for Reject / Return / Authorize with audit note)
  const [noteModal, setNoteModal] = useState(null); // { title, subtitle, confirmLabel, variant, onConfirm }
  const [decisionNote, setDecisionNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // One-time Password Reset Token Modal
  const [tokenModal, setTokenModal] = useState(null); // { email, token, expiresAt }

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && VALID_TABS.includes(t)) setTab(t);
  }, [searchParams]);

  const switchTab = (next) => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const load = async () => {
    setLoading(true);
    try {
      const [lRes, clRes, tsRes, pRes, rRes, cRes, taRes, aRes] = await Promise.all([
        api.get('/api/v1/hrms/leave/requests').catch(() => ({ data: { requests: [] } })),
        api.get('/api/v1/hrms/claims').catch(() => ({ data: { claims: [] } })),
        api.get('/api/v1/hrms/timesheets').catch(() => ({ data: { timesheets: [] } })),
        api.get('/api/v1/hrms/profile-requests').catch(() => ({ data: { requests: [] } })),
        api.get('/api/v1/hrms/lifecycle/reset-requests').catch(() => ({ data: { requests: [] } })),
        api.get('/api/v1/hrms/v2/attendance/corrections').catch(() => ({ data: { corrections: [] } })),
        api.get('/api/v1/hrms/v2/attendance/temp-access').catch(() => ({ data: { requests: [] } })),
        api.get('/api/v1/hrms/lifecycle/audit-events').catch(() => ({ data: { events: [] } })),
      ]);
      setLeaveReqs(lRes.data?.requests || []);
      setClaims(clRes.data?.claims || []);
      setTimesheets(tsRes.data?.timesheets || []);
      setProfileReqs(pRes.data?.requests || []);
      setResetReqs(rRes.data?.requests || []);
      setCorrections(cRes.data?.corrections || []);
      setTempAccess(taRes.data?.requests || []);
      setAudits(aRes.data?.events || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const counts = useMemo(() => ({
    leave: leaveReqs.filter((r) => r.status === 'pending').length,
    claims: claims.filter((c) => c.status === 'pending').length,
    timesheets: timesheets.filter((t) => ['submitted', 'supervisor_certified'].includes(t.status)).length,
    profile: profileReqs.filter((r) => r.status === 'pending').length,
    resets: resetReqs.filter((r) => r.status === 'pending').length,
    corrections: corrections.filter((c) => c.status === 'pending').length,
    tempAccess: tempAccess.filter((t) => t.status === 'pending').length,
  }), [leaveReqs, claims, timesheets, profileReqs, resetReqs, corrections, tempAccess]);

  const totalPending =
    counts.leave + counts.claims + counts.timesheets + counts.profile + counts.resets + counts.corrections + counts.tempAccess;

  const filterByStatus = (list, pendingFn) => {
    if (statusFilter === 'pending') return list.filter(pendingFn);
    if (statusFilter === 'reviewed') return list.filter((item) => !pendingFn(item));
    return list;
  };

  const openNoteModal = (cfg) => {
    setDecisionNote('');
    setNoteModal(cfg);
  };

  const runDecision = async (fn, successMsg) => {
    try {
      const res = await fn();
      if (res.data?.success) {
        showToast(typeof successMsg === 'function' ? successMsg(res.data) : successMsg, 'success');
        load();
        return res.data;
      }
      showToast(res.data?.message || 'Action failed.', 'error');
      return null;
    } catch (err) {
      showToast(err?.response?.data?.message || 'Action failed.', 'error');
      return null;
    }
  };

  const handleConfirmNote = async (e) => {
    e.preventDefault();
    if (!noteModal) return;
    setSavingNote(true);
    try {
      await noteModal.onConfirm(decisionNote.trim());
      setNoteModal(null);
      setDecisionNote('');
    } finally {
      setSavingNote(false);
    }
  };

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return audits;
    return audits.filter((a) =>
      [a.action, a.entityType, a.entityId, a.actorRole, a.reason].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }, [audits, auditSearch]);

  const copyToken = () => {
    if (!tokenModal) return;
    const text = `Xentra People Password Reset\nEmail: ${tokenModal.email}\nReset Token: ${tokenModal.token}\nExpires: ${new Date(tokenModal.expiresAt).toLocaleString()}`;
    navigator.clipboard?.writeText(text);
    showToast('Reset token copied!', 'success');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>HR Approvals &amp; Audit</h1>
          <p>Central command queue for leave, claims, timesheets, profile edits, password resets, attendance corrections, and immutable audit history.</p>
        </div>
        <div className="xp-row">
          <select
            className="xp-select"
            style={{ width: 150, height: 36 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Only</option>
            <option value="reviewed">Reviewed Only</option>
          </select>
          <Button variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Total Pending</div><div className="xp-kpi-val">{totalPending}</div><div className="xp-kpi-sub">Across all queues</div></div>
          <div className="xp-kpi-icon" style={{ background: totalPending > 0 ? '#fffbeb' : '#ecfdf5', color: totalPending > 0 ? '#b45309' : '#059669' }}><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Leave &amp; Claims</div><div className="xp-kpi-val">{counts.leave + counts.claims}</div><div className="xp-kpi-sub">{counts.leave} leave · {counts.claims} claims</div></div>
          <div className="xp-kpi-icon"><CalendarOff size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Timesheets &amp; Edits</div><div className="xp-kpi-val">{counts.timesheets + counts.profile + counts.corrections}</div><div className="xp-kpi-sub">{counts.timesheets} sheets · {counts.corrections} fixes</div></div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><ClipboardCheck size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Resets &amp; Audit</div><div className="xp-kpi-val">{counts.resets}</div><div className="xp-kpi-sub">{audits.length} audit events logged</div></div>
          <div className="xp-kpi-icon" style={{ background: '#f5f3ff', color: '#6d28d9' }}><ShieldAlert size={20} /></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="xp-tabs">
        <button type="button" className={`xp-tab ${tab === 'leave' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('leave')}>
          <CalendarOff size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Leave ({counts.leave})
        </button>
        <button type="button" className={`xp-tab ${tab === 'claims' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('claims')}>
          <Receipt size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Claims ({counts.claims})
        </button>
        <button type="button" className={`xp-tab ${tab === 'timesheets' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('timesheets')}>
          <ClipboardCheck size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Timesheets ({counts.timesheets})
        </button>
        <button type="button" className={`xp-tab ${tab === 'profile' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('profile')}>
          <FileCheck2 size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Profile ({counts.profile})
        </button>
        <button type="button" className={`xp-tab ${tab === 'resets' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('resets')}>
          <ShieldAlert size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Resets ({counts.resets})
        </button>
        <button type="button" className={`xp-tab ${tab === 'corrections' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('corrections')}>
          <Clock size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Attendance ({counts.corrections})
        </button>
        <button type="button" className={`xp-tab ${tab === 'temp-access' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('temp-access')}>
          <MapPin size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Temp Access ({counts.tempAccess})
        </button>
        <button type="button" className={`xp-tab ${tab === 'audit' ? 'xp-tab--active' : ''}`} onClick={() => switchTab('audit')}>
          <History size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Audit Log ({audits.length})
        </button>
      </div>

      {/* 1. LEAVE */}
      {tab === 'leave' && (
        <Card title="Leave & Emergency Leave Requests" subtitle="Approving deducts annual balance, notifies the employee, and logs to Audit Trail.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason / Note</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(leaveReqs, (l) => l.status === 'pending').map((l) => (
                  <tr key={l.id}>
                    <td><strong>{l.employee_name || l.employee_id}</strong><div className="xp-muted" style={{ fontSize: 11.5 }}>{l.employee_id}</div></td>
                    <td><Badge tone={l.is_emergency ? 'danger' : 'neutral'}>{l.is_emergency ? 'Emergency' : l.leave_type}</Badge></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)}</td>
                    <td>{l.total_days}</td>
                    <td style={{ maxWidth: 200 }}>
                      <div>{l.reason || '—'}</div>
                      {l.review_note && <div className="xp-muted" style={{ fontSize: 11.5 }}>HR: {l.review_note}</div>}
                    </td>
                    <td><Badge tone={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>{l.status}</Badge></td>
                    <td>
                      <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        {l.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => runDecision(() => api.post(`/api/v1/hrms/leave/requests/${l.id}/decide`, { decision: 'approved' }), 'Leave approved & employee notified.')}
                            >
                              <Check size={14} /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                openNoteModal({
                                  title: 'Reject Leave Request',
                                  subtitle: `${l.employee_name || l.employee_id} · ${String(l.start_date).slice(0, 10)}`,
                                  confirmLabel: 'Reject Leave',
                                  variant: 'danger',
                                  onConfirm: (note) =>
                                    runDecision(() => api.post(`/api/v1/hrms/leave/requests/${l.id}/decide`, { decision: 'rejected', note }), 'Leave rejected & employee notified.'),
                                })
                              }
                            >
                              <X size={14} /> Reject
                            </Button>
                          </>
                        )}
                        {l.status === 'approved' && l.excess_treatment === 'pending_hr' && (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => runDecision(() => api.post(`/api/v1/hrms/leave/requests/${l.id}/decide`, { decision: 'approved', excessTreatment: 'paid' }), 'Marked excess as paid.')}>Mark Paid</Button>
                            <Button size="sm" variant="secondary" onClick={() => runDecision(() => api.post(`/api/v1/hrms/leave/requests/${l.id}/decide`, { decision: 'approved', excessTreatment: 'unpaid' }), 'Marked excess as unpaid.')}>Mark Unpaid</Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filterByStatus(leaveReqs, (l) => l.status === 'pending').length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching leave requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 2. CLAIMS */}
      {tab === 'claims' && (
        <Card title="Expense Claims" subtitle="Self-approval is strictly blocked on the server. Approved claims flow into Payroll." action={<Link to="/dashboard/claims" className="xp-auth-link">Open Claims</Link>}>
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Category</th><th>Amount</th><th>Description</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(claims, (c) => c.status === 'pending').map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.employee_name || c.employee_id}</strong><div className="xp-muted" style={{ fontSize: 11.5 }}>{c.employee_id}</div></td>
                    <td>{c.category}</td>
                    <td><strong>{c.currency || 'SGD'} {Number(c.amount).toFixed(2)}</strong></td>
                    <td>{c.description || '—'}</td>
                    <td><Badge tone={c.status === 'approved' || c.status === 'paid' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>{c.status}</Badge></td>
                    <td>
                      {c.status === 'pending' && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button size="sm" onClick={() => runDecision(() => api.post(`/api/v1/hrms/claims/${c.id}/decide`, { decision: 'approved' }), 'Claim approved.')}>
                            <Check size={14} /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Reject Expense Claim',
                                subtitle: `${c.employee_name || c.employee_id} · ${c.currency || 'SGD'} ${Number(c.amount).toFixed(2)}`,
                                confirmLabel: 'Reject Claim',
                                variant: 'danger',
                                onConfirm: (note) =>
                                  runDecision(() => api.post(`/api/v1/hrms/claims/${c.id}/decide`, { decision: 'rejected', note }), 'Claim rejected.'),
                              })
                            }
                          >
                            <X size={14} /> Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(claims, (c) => c.status === 'pending').length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching expense claims.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 3. TIMESHEETS */}
      {tab === 'timesheets' && (
        <Card title="Timesheets Awaiting HR Approval" subtitle="Submitted or supervisor-certified timesheets ready for HR sign-off." action={<Link to="/dashboard/timesheet" className="xp-auth-link">Open Timesheets</Link>}>
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Period</th><th>Normal / OT</th><th>Leave</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(timesheets, (t) => ['submitted', 'supervisor_certified'].includes(t.status)).map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.employee_name || t.employee_id}</strong><div className="xp-muted" style={{ fontSize: 11.5 }}>{t.employee_id} · v{t.version}</div></td>
                    <td>{t.period_month}</td>
                    <td>{Number(t.total_normal_hours || 0).toFixed(1)}h / <strong>{Number(t.total_ot_hours || 0).toFixed(1)}h</strong></td>
                    <td>{t.total_leave_days ?? 0}d</td>
                    <td><Badge tone={t.status === 'payroll_locked' || t.status === 'hr_approved' ? 'success' : t.status === 'returned' ? 'danger' : 'primary'}>{t.status}</Badge></td>
                    <td>
                      {['submitted', 'supervisor_certified'].includes(t.status) && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button size="sm" onClick={() => runDecision(() => api.post(`/api/v1/hrms/timesheets/${t.id}/transition`, { action: 'approve' }), 'Timesheet HR approved.')}>
                            <Check size={14} /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Return Timesheet',
                                subtitle: `${t.employee_name || t.employee_id} · ${t.period_month}`,
                                confirmLabel: 'Return Timesheet',
                                variant: 'danger',
                                required: true,
                                onConfirm: (reason) =>
                                  runDecision(() => api.post(`/api/v1/hrms/timesheets/${t.id}/transition`, { action: 'return', reason }), 'Timesheet returned for correction.'),
                              })
                            }
                          >
                            Return
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(timesheets, (t) => ['submitted', 'supervisor_certified'].includes(t.status)).length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching timesheets.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 4. PROFILE CHANGES */}
      {tab === 'profile' && (
        <Card title="Employee Profile Change Requests" subtitle="Old vs. new values are audited; approved changes publish automatically.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Field</th><th>Old Value</th><th>Requested Value</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(profileReqs, (r) => r.status === 'pending').map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.employee_name || r.employee_id}</strong><div className="xp-muted" style={{ fontSize: 11.5 }}>{r.category}</div></td>
                    <td>{r.field_name}</td>
                    <td>{r.old_value || '—'}</td>
                    <td><strong>{r.new_value}</strong></td>
                    <td><Badge tone={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>{r.status}</Badge></td>
                    <td>
                      {r.status === 'pending' && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button size="sm" onClick={() => runDecision(() => api.post(`/api/v1/hrms/profile-requests/${r.id}/decide`, { decision: 'approved' }), 'Profile change approved & published.')}>
                            <Check size={14} /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Reject Profile Change',
                                subtitle: `${r.employee_name || r.employee_id} · ${r.field_name}`,
                                confirmLabel: 'Reject Change',
                                variant: 'danger',
                                onConfirm: (note) =>
                                  runDecision(() => api.post(`/api/v1/hrms/profile-requests/${r.id}/decide`, { decision: 'rejected', note }), 'Profile change rejected.'),
                              })
                            }
                          >
                            <X size={14} /> Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(profileReqs, (r) => r.status === 'pending').length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching profile change requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 5. PASSWORD RESETS */}
      {tab === 'resets' && (
        <Card title="HR-Authorised Password Reset Requests" subtitle="Employees cannot self-reset passwords; HR authorizes a single-use expiring token.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Email</th><th>Employee ID</th><th>Reason</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(resetReqs, (r) => r.status === 'pending').map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.email}</strong></td>
                    <td>{r.employeeId || '—'}</td>
                    <td>{r.reason || '—'}</td>
                    <td><Badge tone={r.status === 'approved' || r.status === 'completed' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>{r.status}</Badge></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(r.requestedAt).toLocaleString()}</td>
                    <td>
                      {r.status === 'pending' && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button
                            size="sm"
                            onClick={async () => {
                              const data = await runDecision(
                                () => api.post(`/api/v1/hrms/lifecycle/reset-requests/${r.id}/decide`, { decision: 'approved' }),
                                'Password reset authorized!'
                              );
                              if (data?.singleUseResetToken) {
                                setTokenModal({ email: r.email, token: data.singleUseResetToken, expiresAt: data.expiresAt });
                              }
                            }}
                          >
                            Authorize
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Reject Password Reset',
                                subtitle: r.email,
                                confirmLabel: 'Reject Reset',
                                variant: 'danger',
                                onConfirm: (note) =>
                                  runDecision(() => api.post(`/api/v1/hrms/lifecycle/reset-requests/${r.id}/decide`, { decision: 'rejected', note }), 'Password reset rejected.'),
                              })
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(resetReqs, (r) => r.status === 'pending').length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching password reset requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 6. ATTENDANCE CORRECTIONS */}
      {tab === 'corrections' && (
        <Card title="Attendance Correction Requests" subtitle="Original GPS events stay immutable; approved corrections record adjusted hours separately.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Date</th><th>Requested Hrs</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(corrections, (c) => c.status === 'pending').map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.employee_name || c.employee_id}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{String(c.work_date).slice(0, 10)}</td>
                    <td>{c.requested_hours ?? '—'}</td>
                    <td>{c.reason}</td>
                    <td><Badge tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>{c.status}</Badge></td>
                    <td>
                      {c.status === 'pending' && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button size="sm" onClick={() => runDecision(() => api.post(`/api/v1/hrms/v2/attendance/corrections/${c.id}/decide`, { decision: 'approved' }), 'Correction approved.')}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Reject Attendance Correction',
                                subtitle: `${c.employee_name || c.employee_id} · ${String(c.work_date).slice(0, 10)}`,
                                confirmLabel: 'Reject Correction',
                                variant: 'danger',
                                onConfirm: (note) =>
                                  runDecision(() => api.post(`/api/v1/hrms/v2/attendance/corrections/${c.id}/decide`, { decision: 'rejected', note }), 'Correction rejected.'),
                              })
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(corrections, (c) => c.status === 'pending').length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching correction requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 6b. TEMPORARY SITE ACCESS */}
      {tab === 'temp-access' && (
        <Card title="Temporary Site Access Requests" subtitle="Allow employees to check in at a site outside their permanent assignment for a single date.">
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Employee</th><th>Site</th><th>Date</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {filterByStatus(tempAccess, (t) => t.status === 'pending').map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.employeeName}</strong><div className="xp-muted" style={{ fontSize: 12 }}>{t.employeeId}</div></td>
                    <td>{t.siteName}</td>
                    <td>{t.workDate}</td>
                    <td>
                      {t.reason}
                      {t.reviewNote && <div className="xp-muted" style={{ fontSize: 12 }}>Note: {t.reviewNote}</div>}
                    </td>
                    <td><Badge tone={t.status === 'approved' ? 'success' : t.status === 'rejected' ? 'danger' : 'warning'}>{t.status}</Badge></td>
                    <td>
                      {t.status === 'pending' && (
                        <div className="xp-row" style={{ gap: 6 }}>
                          <Button size="sm" onClick={() => runDecision(() => api.post(`/api/v1/hrms/v2/attendance/temp-access/${t.id}/decide`, { decision: 'approved' }), 'Temporary site access approved.')}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              openNoteModal({
                                title: 'Reject Temporary Site Access',
                                subtitle: `${t.employeeName} · ${t.siteName} · ${t.workDate}`,
                                confirmLabel: 'Reject Request',
                                variant: 'danger',
                                onConfirm: (note) =>
                                  runDecision(() => api.post(`/api/v1/hrms/v2/attendance/temp-access/${t.id}/decide`, { decision: 'rejected', note }), 'Temporary site access rejected.'),
                              })
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filterByStatus(tempAccess, (t) => t.status === 'pending').length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching temporary site access requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 7. AUDIT LOG */}
      {tab === 'audit' && (
        <Card
          title="Immutable Audit Trail"
          subtitle="Append-only log of security, profile, attendance, leave, supervisor, statutory, and payroll actions."
          action={
            <div style={{ width: 240 }}>
              <Input icon={Search} placeholder="Filter action, entity, role…" value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} />
            </div>
          }
        >
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Role</th><th>Reason</th></tr></thead>
              <tbody>
                {filteredAudits.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.createdAt).toLocaleString()}</td>
                    <td><Badge tone="primary">{a.action}</Badge></td>
                    <td>{a.entityType} {a.entityId ? `· ${String(a.entityId).slice(0, 12)}` : ''}</td>
                    <td>{a.actorRole || '—'}</td>
                    <td>{a.reason || '—'}</td>
                  </tr>
                ))}
                {filteredAudits.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching audit events.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Review Note Modal */}
      <Modal
        open={Boolean(noteModal)}
        onClose={() => setNoteModal(null)}
        title={noteModal?.title || 'Decision Note'}
        subtitle={noteModal?.subtitle || ''}
      >
        <form onSubmit={handleConfirmNote} className="xp-stack">
          <div className="xp-field">
            <label className="xp-label">
              Note / Reason {noteModal?.required && <span className="xp-req">*</span>}
            </label>
            <textarea
              className="xp-textarea"
              placeholder="Add context recorded in the Audit Trail and shared with the employee…"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              required={Boolean(noteModal?.required)}
            />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setNoteModal(null)}>Cancel</Button>
            <Button type="submit" variant={noteModal?.variant || 'primary'} loading={savingNote}>
              {noteModal?.confirmLabel || 'Confirm'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-time Reset Token Modal */}
      <Modal
        open={Boolean(tokenModal)}
        onClose={() => setTokenModal(null)}
        title="Single-Use Password Reset Token"
        subtitle="Share securely with the employee — shown only once and expires in 24 hours."
      >
        {tokenModal && (
          <div className="xp-stack">
            <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13.5, lineHeight: 1.8 }}>
              <div><strong>Email:</strong> {tokenModal.email}</div>
              <div><strong>Token:</strong> <code style={{ wordBreak: 'break-all' }}>{tokenModal.token}</code></div>
              <div><strong>Expires:</strong> {new Date(tokenModal.expiresAt).toLocaleString()}</div>
            </div>
            <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={copyToken}><Copy size={14} /> Copy Token</Button>
              <Button onClick={() => setTokenModal(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
