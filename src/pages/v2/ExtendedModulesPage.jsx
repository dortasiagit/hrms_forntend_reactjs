import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ShieldCheck,
  Receipt,
  TrendingUp,
  Plus,
  UserCheck,
  Smartphone,
  ClipboardCheck,
  ArrowRight,
  Edit3,
  Copy,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Modal, Input, Select } from '../../components/ui/UIKit.jsx';

const SUP_FLOW_STEPS = [
  { icon: Plus, title: '1. Invite Supervisor', desc: 'Set client, site, workers & password' },
  { icon: Smartphone, title: '2. Scoped Login', desc: 'Zero salary, bank, or doc access' },
  { icon: ClipboardCheck, title: '3. Certify Hours', desc: 'Approve, return, or reject events' },
  { icon: ShieldCheck, title: '4. HR Final Sync', desc: 'Sent to hr_pending + audited' },
];

const emptySupForm = () => ({
  id: null,
  name: '',
  email: '',
  tempPassword: '',
  clientName: '',
  projectCode: '',
  siteId: '',
  assignedWorkerIds: [],
  validFrom: new Date().toISOString().slice(0, 10),
  validTo: '',
});

export function SupervisorsPage() {
  const { showToast } = useAuth();
  const [tab, setTab] = useState('supervisors');
  const [supervisors, setSupervisors] = useState([]);
  const [events, setEvents] = useState([]);
  const [pendingCertCount, setPendingCertCount] = useState(0);
  const [sites, setSites] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptySupForm);
  const [credsModal, setCredsModal] = useState(null);
  const [certEdits, setCertEdits] = useState({}); // eventId -> hours

  const load = async () => {
    const [sRes, eRes, cRes] = await Promise.all([
      api.get('/api/v1/hrms/supervisors').catch(() => ({ data: { supervisors: [], pendingCertificationCount: 0 } })),
      api.get('/api/v1/hrms/employees').catch(() => ({ data: { employees: [], sites: [] } })),
      api.get('/api/v1/hrms/supervisors/certifications').catch(() => ({ data: { events: [] } })),
    ]);
    setSupervisors(sRes.data?.supervisors || []);
    setPendingCertCount(sRes.data?.pendingCertificationCount || 0);
    setSites(eRes.data?.sites || []);
    setEmployees(eRes.data?.employees || []);
    setEvents(cRes.data?.events || []);
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setForm(emptySupForm());
    setOpen(true);
  };

  const openEdit = (s) => {
    setForm({
      id: s.id,
      name: s.supervisor_name || '',
      email: s.supervisor_email || '',
      tempPassword: '',
      clientName: s.client_name || '',
      projectCode: s.project_code || '',
      siteId: s.site_id || '',
      assignedWorkerIds: Array.isArray(s.assigned_worker_ids) ? s.assigned_worker_ids : [],
      validFrom: s.valid_from ? String(s.valid_from).slice(0, 10) : new Date().toISOString().slice(0, 10),
      validTo: s.valid_to ? String(s.valid_to).slice(0, 10) : '',
    });
    setOpen(true);
  };

  const toggleWorker = (empId) => {
    setForm((prev) => ({
      ...prev,
      assignedWorkerIds: prev.assignedWorkerIds.includes(empId)
        ? prev.assignedWorkerIds.filter((id) => id !== empId)
        : [...prev.assignedWorkerIds, empId],
    }));
  };

  const submitForm = async (e) => {
    e.preventDefault();
    if (form.tempPassword && form.tempPassword.length < 8) {
      return showToast('Password must be at least 8 characters.', 'error');
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        tempPassword: form.tempPassword || undefined,
        clientName: form.clientName,
        projectCode: form.projectCode || undefined,
        siteId: form.siteId || null,
        assignedWorkerIds: form.assignedWorkerIds,
        validFrom: form.validFrom || undefined,
        validTo: form.validTo || null,
      };
      const res = form.id
        ? await api.put(`/api/v1/hrms/supervisors/${form.id}`, payload)
        : await api.post('/api/v1/hrms/supervisors', payload);
      if (!res.data?.success) {
        return showToast(res.data?.message || 'Failed to save supervisor.', 'error');
      }
      showToast(form.id ? 'Supervisor updated.' : 'External client supervisor created!', 'success');
      setOpen(false);
      if (res.data.credentials?.temporaryPassword) {
        setCredsModal(res.data.credentials);
      } else if (res.data.credentials?.existingAccount) {
        showToast('Linked to existing account (password unchanged).', 'success');
      }
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save supervisor.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (s) => {
    if (!window.confirm(`Revoke access for ${s.supervisor_name}? Their active sessions will be signed out immediately.`)) return;
    try {
      const res = await api.post(`/api/v1/hrms/supervisors/${s.id}/revoke`);
      if (!res.data?.success) return showToast(res.data?.message || 'Revoke failed.', 'error');
      showToast('Supervisor access revoked.', 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Revoke failed.', 'error');
    }
  };

  const reactivate = async (s) => {
    try {
      const res = await api.post(`/api/v1/hrms/supervisors/${s.id}/reactivate`);
      if (!res.data?.success) return showToast(res.data?.message || 'Reactivate failed.', 'error');
      showToast('Supervisor access reactivated.', 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Reactivate failed.', 'error');
    }
  };

  const certifyEvent = async (ev, decision) => {
    const rawHours = certEdits[ev.id] !== undefined ? certEdits[ev.id] : ev.declared_hours;
    try {
      const res = await api.post('/api/v1/hrms/supervisors/certify', {
        attendanceEventId: ev.id,
        decision,
        certifiedHours: rawHours != null && rawHours !== '' ? Number(rawHours) : undefined,
      });
      const outcome = res.data?.results?.[0];
      if (!res.data?.success || !outcome?.ok) {
        return showToast(outcome?.message || res.data?.message || 'Certification failed.', 'error');
      }
      showToast(`Attendance ${decision} (certified: ${outcome.certifiedHours ?? '—'}h).`, 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Certification failed.', 'error');
    }
  };

  const copyCreds = () => {
    if (!credsModal) return;
    const text = `Xentra People Supervisor Login\nEmail: ${credsModal.email}\nPassword: ${credsModal.temporaryPassword}\nURL: ${window.location.origin}/login`;
    navigator.clipboard?.writeText(text);
    showToast('Login credentials copied!', 'success');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>External Client Supervisors</h1>
          <p>Scoped access to certify site attendance hours — zero access to salary, bank, or personal docs.</p>
        </div>
        <Button size="sm" onClick={openCreate}><Plus size={15} /> Invite Supervisor</Button>
      </div>

      {/* Visual Flow Banner */}
      <Card title="Supervisor Certification Flow" subtitle="How external client supervisors verify worker hours">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
          {SUP_FLOW_STEPS.map((step, i) => (
            <div
              key={step.title}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid rgba(15, 23, 42, 0.06)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div className="xp-kpi-icon" style={{ width: 36, height: 36, borderRadius: 10 }}>
                <step.icon size={17} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 13, color: '#0f172a' }}>{step.title}</strong>
                <span className="xp-muted" style={{ fontSize: 11.5 }}>{step.desc}</span>
              </div>
              {i < SUP_FLOW_STEPS.length - 1 && <ArrowRight size={14} color="#94a3b8" style={{ flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      </Card>

      <div className="xp-tabs">
        <button type="button" className={`xp-tab ${tab === 'supervisors' ? 'xp-tab--active' : ''}`} onClick={() => setTab('supervisors')}>
          <UserCheck size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Supervisors ({supervisors.length})
        </button>
        <button type="button" className={`xp-tab ${tab === 'certifications' ? 'xp-tab--active' : ''}`} onClick={() => setTab('certifications')}>
          <ClipboardCheck size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Certification Queue ({pendingCertCount})
        </button>
      </div>

      {tab === 'supervisors' && (
        <Card>
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead>
                <tr>
                  <th>Supervisor</th>
                  <th>Client / Project</th>
                  <th>Site</th>
                  <th>Assigned Workers</th>
                  <th>Validity</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {supervisors.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.supervisor_name}</strong>
                      <div className="xp-muted" style={{ fontSize: 12 }}>{s.supervisor_email}</div>
                    </td>
                    <td>
                      {s.client_name}
                      {s.project_code && <div className="xp-muted" style={{ fontSize: 11.5 }}>{s.project_code}</div>}
                    </td>
                    <td>{s.site_name ? <Badge tone="primary">{s.site_name}</Badge> : <span className="xp-muted">All sites</span>}</td>
                    <td>
                      {Array.isArray(s.assigned_worker_ids) && s.assigned_worker_ids.length
                        ? s.assigned_worker_ids.join(', ')
                        : <span className="xp-muted">All site workers</span>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {String(s.valid_from || '').slice(0, 10)} → {s.valid_to ? String(s.valid_to).slice(0, 10) : 'No expiry'}
                    </td>
                    <td><Badge tone={s.is_active ? 'success' : 'danger'}>{s.is_active ? 'Active' : 'Revoked'}</Badge></td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        <Button size="sm" variant="secondary" onClick={() => openEdit(s)}>
                          <Edit3 size={13} /> Edit
                        </Button>
                        {s.is_active ? (
                          <Button size="sm" variant="danger" onClick={() => revoke(s)}>Revoke</Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => reactivate(s)}>
                            <RotateCcw size={13} /> Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {supervisors.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>
                      No external supervisors created yet. Click <strong>Invite Supervisor</strong> to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'certifications' && (
        <Card
          title="Attendance Hours Certification Queue"
          subtitle="Original declared hours are preserved; certified hours move to HR pending approval."
        >
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Site / Date</th>
                  <th>Declared</th>
                  <th>Certified Hrs</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => {
                  const canAct = !ev.is_locked && ['supervisor_pending', 'needs_review'].includes(ev.verification_status);
                  return (
                    <tr key={ev.id}>
                      <td>
                        <strong>{ev.employee_name || ev.employee_id}</strong>
                        <div className="xp-muted" style={{ fontSize: 11.5 }}>{ev.employee_id}</div>
                      </td>
                      <td>
                        {ev.site_name || '—'}
                        <div className="xp-muted" style={{ fontSize: 11.5 }}>{String(ev.work_date).slice(0, 10)} · {ev.mode}</div>
                      </td>
                      <td>{ev.declared_hours != null ? `${ev.declared_hours}h` : '—'}</td>
                      <td>
                        {canAct ? (
                          <input
                            type="number"
                            step="0.25"
                            min="0"
                            className="xp-input"
                            style={{ width: 88, height: 34, border: '1px solid #cbd5e1', background: '#fff' }}
                            value={certEdits[ev.id] !== undefined ? certEdits[ev.id] : (ev.declared_hours ?? '')}
                            onChange={(e) => setCertEdits((prev) => ({ ...prev, [ev.id]: e.target.value }))}
                          />
                        ) : (
                          <strong>{ev.certified_hours != null ? `${ev.certified_hours}h` : '—'}</strong>
                        )}
                      </td>
                      <td>
                        <Badge tone={ev.verification_status === 'hr_pending' || ev.verification_status === 'approved' ? 'success' : ev.verification_status === 'rejected' ? 'danger' : 'warning'}>
                          {ev.verification_status}
                        </Badge>
                      </td>
                      <td>
                        {canAct ? (
                          <div className="xp-row" style={{ gap: 6 }}>
                            <Button size="sm" onClick={() => certifyEvent(ev, 'approved')}><Check size={13} /> Certify</Button>
                            <Button size="sm" variant="secondary" onClick={() => certifyEvent(ev, 'returned')}>Return</Button>
                            <Button size="sm" variant="danger" onClick={() => certifyEvent(ev, 'rejected')}><X size={13} /></Button>
                          </div>
                        ) : (
                          <span className="xp-muted" style={{ fontSize: 12 }}>{ev.is_locked ? 'Locked' : 'Processed'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {events.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>
                      No v2 attendance events yet. Events submitted from the mobile app or Attendance v2 API will appear here for certification.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Invite / Edit Supervisor Drawer */}
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? 'Edit External Supervisor' : 'Invite External Supervisor'}
        subtitle="Creates a restricted login scoped only to the selected site and workers."
      >
        <form onSubmit={submitForm} className="xp-stack">
          <Input label="Supervisor Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={Boolean(form.id)} required />
          <Input
            type="password"
            label={form.id ? 'Reset Password (optional, min 8 chars)' : 'Temporary Password (optional, min 8 chars)'}
            placeholder={form.id ? 'Leave blank to keep current password' : 'Leave blank to auto-generate & show once'}
            value={form.tempPassword}
            onChange={(e) => setForm({ ...form, tempPassword: e.target.value })}
          />
          <div className="xp-grid-2">
            <Input label="Client Name" placeholder="e.g. ABC Construction" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} required />
            <Input label="Project Code" placeholder="e.g. PRJ-01" value={form.projectCode} onChange={(e) => setForm({ ...form, projectCode: e.target.value })} />
          </div>
          <Select
            label="Site Scope"
            value={form.siteId}
            onChange={(e) => setForm({ ...form, siteId: e.target.value })}
            options={[
              { value: '', label: 'All sites' },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.mode || 'GPS'})` })),
            ]}
          />
          <div className="xp-grid-2">
            <Input type="date" label="Valid From" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} required />
            <Input type="date" label="Valid To (optional)" value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} />
          </div>
          <div className="xp-stack" style={{ gap: 6 }}>
            <span className="xp-label">Assigned Workers (leave unchecked for all site workers)</span>
            <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {employees.map((emp) => (
                <label
                  key={emp.id}
                  className="xp-row-between"
                  style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #e5e7eb', cursor: 'pointer', fontSize: 13 }}
                >
                  <div className="xp-row" style={{ gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={form.assignedWorkerIds.includes(emp.id)}
                      onChange={() => toggleWorker(emp.id)}
                    />
                    <span><strong>{emp.name}</strong> ({emp.id})</span>
                  </div>
                  <span className="xp-muted" style={{ fontSize: 11.5 }}>{emp.department || 'Unassigned'}</span>
                </label>
              ))}
            </div>
          </div>
          <Button type="submit" fullWidth size="lg" loading={saving}>
            {form.id ? 'Save Changes' : 'Create Scoped Supervisor'}
          </Button>
        </form>
      </Drawer>

      {/* One-time Credentials Modal */}
      <Modal
        open={Boolean(credsModal)}
        onClose={() => setCredsModal(null)}
        title="Supervisor Login Credentials"
        subtitle="Share these securely — the temporary password is shown only once."
      >
        {credsModal && (
          <div className="xp-stack">
            <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13.5, lineHeight: 1.8 }}>
              <div><strong>Email:</strong> {credsModal.email}</div>
              <div><strong>Password:</strong> <code>{credsModal.temporaryPassword}</code></div>
              <div><strong>Sign-in URL:</strong> {window.location.origin}/login</div>
            </div>
            <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={copyCreds}><Copy size={14} /> Copy Credentials</Button>
              <Button onClick={() => setCredsModal(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function ClaimsPage() {
  const { showToast } = useAuth();
  const [claims, setClaims] = useState([]);
  const [form, setForm] = useState({ category: 'Transport', amount: '', description: '' });

  const load = () => api.get('/api/v1/hrms/claims').then((r) => setClaims(r.data?.claims || []));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/hrms/claims', form);
    if (res.data?.success) { showToast('Claim submitted.', 'success'); setForm({ category: 'Transport', amount: '', description: '' }); load(); }
  };

  const decide = async (id, decision) => {
    const res = await api.post(`/api/v1/hrms/claims/${id}/decide`, { decision }).catch((err) => ({ data: err.response?.data }));
    if (res.data?.success) { showToast(`Claim ${decision}.`, 'success'); load(); }
    else showToast(res.data?.message || 'Action blocked.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div><h1>Claims & Reimbursements</h1><p>Self-approval is strictly blocked on the server.</p></div>
      </div>
      <Card title="Submit Claim">
        <form onSubmit={submit} className="xp-grid-3">
          <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
          <Input type="number" step="0.01" label="Amount (SGD)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div><Button type="submit"><Receipt size={14} /> Submit</Button></div>
        </form>
      </Card>
      <Card title="Submitted Claims">
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead><tr><th>Employee</th><th>Category</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.employee_name || c.employee_id}</strong></td>
                  <td>{c.category}</td>
                  <td>{c.currency} {Number(c.amount).toFixed(2)}</td>
                  <td><Badge tone={c.status === 'approved' || c.status === 'paid' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>{c.status}</Badge></td>
                  <td>{c.status === 'pending' && <div className="xp-row"><Button size="sm" onClick={() => decide(c.id, 'approved')}>Approve</Button><Button size="sm" variant="danger" onClick={() => decide(c.id, 'rejected')}>Reject</Button></div>}</td>
                </tr>
              ))}
              {claims.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No claims yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function IntelligencePage() {
  const [metrics, setMetrics] = useState(null);
  useEffect(() => {
    api.get('/api/v1/hrms/intelligence/summary').then((r) => setMetrics(r.data?.metrics || null)).catch(() => {});
  }, []);

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div><h1>Workforce Intelligence</h1><p>Management-only trends across attendance, leave, and payroll.</p></div>
      </div>
      <div className="xp-grid-4">
        <div className="xp-kpi"><div><div className="xp-kpi-label">Active Headcount</div><div className="xp-kpi-val">{metrics?.activeHeadcount ?? 0}</div></div><div className="xp-kpi-icon"><BarChart3 size={20} /></div></div>
        <div className="xp-kpi"><div><div className="xp-kpi-label">Logged Hours</div><div className="xp-kpi-val">{metrics?.totalLoggedHours ?? 0}h</div></div><div className="xp-kpi-icon"><TrendingUp size={20} /></div></div>
        <div className="xp-kpi"><div><div className="xp-kpi-label">Flagged Attendance</div><div className="xp-kpi-val">{metrics?.flaggedAttendanceCount ?? 0}</div></div><div className="xp-kpi-icon" style={{ background: '#fffbeb', color: '#b45309' }}><ShieldCheck size={20} /></div></div>
        <div className="xp-kpi"><div><div className="xp-kpi-label">Outstanding Payroll</div><div className="xp-kpi-val">SGD {metrics?.outstandingPayroll ?? 0}</div></div><div className="xp-kpi-icon" style={{ background: '#fef2f2', color: '#b91c1c' }}><Receipt size={20} /></div></div>
      </div>
    </div>
  );
}
