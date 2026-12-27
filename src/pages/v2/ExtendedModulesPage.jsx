import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  DollarSign,
  Download,
  Paperclip,
  Clock,
  CheckCircle2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Modal, Input, Select } from '../../components/ui/UIKit.jsx';
import { exportToExcel } from '../../utils/exportExcel.js';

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

const CLAIM_CATEGORIES = [
  'Transport',
  'Meals',
  'Medical',
  'Tools & PPE',
  'Accommodation',
  'Parking / ERP',
  'Mobile / Internet',
  'Other',
];

const CLAIM_FLOW_STEPS = [
  { icon: Receipt, title: '1. Submit Claim', desc: 'Amount, date, project & receipt' },
  { icon: Clock, title: '2. HR Queue', desc: 'Sent to Approvals + alert' },
  { icon: CheckCircle2, title: '3. Review', desc: 'Self-approval blocked on server' },
  { icon: DollarSign, title: '4. Reimbursed', desc: 'Mark Paid or sync to Payroll' },
];

export function ClaimsPage() {
  const { showToast, user } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const [claims, setClaims] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptName, setReceiptName] = useState('');
  const [form, setForm] = useState({
    employeeId: '',
    category: 'Transport',
    amount: '',
    currency: 'SGD',
    claimDate: new Date().toISOString().slice(0, 10),
    projectCode: '',
    description: '',
    receiptFileId: null,
  });

  // Reject note modal & Pay modal
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectNote, setRejectNote] = useState('');
  const [payModal, setPayModal] = useState(null);
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const load = async () => {
    const [cRes, eRes] = await Promise.all([
      api.get('/api/v1/hrms/claims').catch(() => ({ data: { claims: [] } })),
      api.get('/api/v1/hrms/employees').catch(() => ({ data: { employees: [] } })),
    ]);
    const list = eRes.data?.employees || [];
    setClaims(cRes.data?.claims || []);
    setEmployees(list);
    setForm((prev) => ({
      ...prev,
      employeeId: prev.employeeId || list[0]?.id || 'EMP-001',
    }));
  };
  useEffect(() => { load(); }, []);

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'claim_receipt');
      if (form.employeeId) fd.append('ownerEmployeeId', form.employeeId);
      const res = await api.post('/api/v1/hrms/private-files/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.success && res.data.file?.id) {
        setForm((prev) => ({ ...prev, receiptFileId: res.data.file.id }));
        setReceiptName(file.name);
        showToast(`Attached receipt: ${file.name}`, 'success');
      } else {
        showToast(res.data?.message || 'Receipt upload failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Receipt upload failed.', 'error');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!Number(form.amount) || Number(form.amount) <= 0) {
      return showToast('Claim amount must be greater than zero.', 'error');
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/v1/hrms/claims', form);
      if (res.data?.success) {
        showToast('Claim submitted & routed to HR Approvals queue!', 'success');
        setForm((prev) => ({
          ...prev,
          amount: '',
          projectCode: '',
          description: '',
          receiptFileId: null,
        }));
        setReceiptName('');
        load();
      } else {
        showToast(res.data?.message || 'Failed to submit claim.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to submit claim.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const decide = async (id, decision, extra = {}) => {
    try {
      const res = await api.post(`/api/v1/hrms/claims/${id}/decide`, { decision, ...extra });
      if (res.data?.success) {
        showToast(`Claim marked ${decision}. Employee notified.`, 'success');
        setRejectModal(null);
        setRejectNote('');
        setPayModal(null);
        setPayRef('');
        setPayNote('');
        load();
      } else {
        showToast(res.data?.message || 'Action blocked.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Action blocked.', 'error');
    }
  };

  const filteredClaims = statusFilter === 'all' ? claims : claims.filter((c) => c.status === statusFilter);
  const sumByStatus = (st) =>
    claims.filter((c) => c.status === st).reduce((s, c) => s + Number(c.amount || 0), 0);

  const handleExport = () => {
    exportToExcel({
      sheetName: 'Claims',
      fileName: 'expense_claims.xlsx',
      columns: [
        { header: 'Employee ID', key: 'employee_id', width: 14 },
        { header: 'Name', key: 'employee_name', width: 22 },
        { header: 'Date', key: 'claim_date', width: 14 },
        { header: 'Category', key: 'category', width: 16 },
        { header: 'Project', key: 'project_code', width: 14 },
        { header: 'Currency', key: 'currency', width: 10 },
        { header: 'Amount', key: 'amount', width: 12 },
        { header: 'Description', key: 'description', width: 28 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Payment Ref', key: 'payment_reference', width: 20 },
        { header: 'Review Note', key: 'review_note', width: 24 },
      ],
      rows: filteredClaims,
    });
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Claims &amp; Reimbursements</h1>
          <p>Submit expense claims with receipts — self-approval is strictly blocked on the server.</p>
        </div>
        <div className="xp-row">
          <select
            className="xp-select"
            style={{ width: 145, height: 36 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
          </select>
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={filteredClaims.length === 0}>
            <Download size={14} /> Export
          </Button>
        </div>
      </div>

      {/* Visual Flow Banner */}
      <Card title="Claim Reimbursement Flow" subtitle="Approved claims auto-include in monthly Payroll runs">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
          {CLAIM_FLOW_STEPS.map((step, i) => (
            <div
              key={step.title}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid rgba(15, 23, 42, 0.06)',
                display: 'flex',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <div className="xp-kpi-icon" style={{ width: 34, height: 34, borderRadius: 10 }}>
                <step.icon size={16} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 12.5, color: '#0f172a' }}>{step.title}</strong>
                <span className="xp-muted" style={{ fontSize: 11 }}>{step.desc}</span>
              </div>
              {i < CLAIM_FLOW_STEPS.length - 1 && <ArrowRight size={13} color="#94a3b8" style={{ flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Pending</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {sumByStatus('pending').toFixed(2)}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#fffbeb', color: '#b45309' }}><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Approved (Unpaid)</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {sumByStatus('approved').toFixed(2)}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><CheckCircle2 size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Paid Total</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {sumByStatus('paid').toFixed(2)}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><DollarSign size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Rejected</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {sumByStatus('rejected').toFixed(2)}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#fef2f2', color: '#b91c1c' }}><X size={20} /></div>
        </div>
      </div>

      <Card title="Submit Claim">
        <form onSubmit={submit} className="xp-stack">
          <div className="xp-grid-3">
            {isAdmin && (
              <Select
                label="Employee"
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                options={
                  employees.length > 0
                    ? employees.map((emp) => ({ value: emp.id, label: `${emp.name} (${emp.id})` }))
                    : [{ value: 'EMP-001', label: 'Administrator (EMP-001)' }]
                }
                required
              />
            )}
            <Select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={CLAIM_CATEGORIES} />
            <Input type="date" label="Claim Date" value={form.claimDate} onChange={(e) => setForm({ ...form, claimDate: e.target.value })} required />
            <Input type="number" step="0.01" min="0.01" label="Amount" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Select label="Currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} options={['SGD', 'USD', 'MYR', 'INR', 'EUR']} />
            <Input label="Project Code (optional)" placeholder="e.g. PRJ-01" value={form.projectCode} onChange={(e) => setForm({ ...form, projectCode: e.target.value })} />
          </div>
          <div className="xp-grid-2">
            <Input label="Description" placeholder="Purpose of expense…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="xp-field">
              <label className="xp-label">Receipt (optional, private)</label>
              <label
                className="xp-btn xp-btn--secondary xp-btn--md"
                style={{ justifyContent: 'flex-start', cursor: 'pointer', fontWeight: 400 }}
              >
                <Paperclip size={15} />
                <span>{uploadingReceipt ? 'Uploading…' : receiptName || 'Attach receipt image or PDF'}</span>
                <input type="file" accept="image/*,.pdf" style={{ display: 'none' }} onChange={handleReceiptUpload} />
              </label>
            </div>
          </div>
          <div>
            <Button type="submit" loading={submitting}><Receipt size={14} /> Submit Claim</Button>
          </div>
        </form>
      </Card>

      <Card title={`Submitted Claims (${filteredClaims.length})`}>
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Category / Project</th>
                <th>Amount</th>
                <th>Description / Note</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredClaims.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.employee_name || c.employee_id}</strong>
                    <div className="xp-muted" style={{ fontSize: 11.5 }}>{c.employee_id}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{String(c.claim_date || '').slice(0, 10)}</td>
                  <td>
                    <div>{c.category}</div>
                    {c.project_code && <div className="xp-muted" style={{ fontSize: 11.5 }}>{c.project_code}</div>}
                  </td>
                  <td>
                    <strong>{c.currency} {Number(c.amount).toFixed(2)}</strong>
                    {c.receipt_file_id && <div className="xp-muted" style={{ fontSize: 11 }}><Paperclip size={10} style={{ verticalAlign: -1 }} /> Receipt attached</div>}
                  </td>
                  <td style={{ maxWidth: 200 }}>
                    <div>{c.description || '—'}</div>
                    {c.payment_reference && <div className="xp-muted" style={{ fontSize: 11 }}>Ref: {c.payment_reference}</div>}
                    {c.review_note && <div className="xp-muted" style={{ fontSize: 11 }}>Note: {c.review_note}</div>}
                  </td>
                  <td>
                    <Badge tone={c.status === 'approved' || c.status === 'paid' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>
                      {c.status}
                    </Badge>
                  </td>
                  <td>
                    <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {isAdmin && c.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => decide(c.id, 'approved')}><Check size={13} /> Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => { setRejectModal(c); setRejectNote(''); }}>Reject</Button>
                        </>
                      )}
                      {isAdmin && c.status === 'approved' && (
                        <Button size="sm" variant="secondary" onClick={() => { setPayModal(c); setPayRef(''); setPayNote(''); }}>
                          <DollarSign size={13} /> Mark Paid
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredClaims.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No matching claims yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reject Note Modal */}
      <Modal
        open={Boolean(rejectModal)}
        onClose={() => setRejectModal(null)}
        title="Reject Expense Claim"
        subtitle={rejectModal ? `${rejectModal.employee_name || rejectModal.employee_id} · ${rejectModal.currency} ${Number(rejectModal.amount).toFixed(2)}` : ''}
      >
        <form onSubmit={(e) => { e.preventDefault(); decide(rejectModal.id, 'rejected', { note: rejectNote }); }} className="xp-stack">
          <Input label="Reason / Note" placeholder="Why is this claim rejected?" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} required />
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setRejectModal(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Reject Claim</Button>
          </div>
        </form>
      </Modal>

      {/* Mark Paid Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title="Mark Claim as Paid"
        subtitle={payModal ? `${payModal.employee_name || payModal.employee_id} · ${payModal.currency} ${Number(payModal.amount).toFixed(2)}` : ''}
      >
        <form onSubmit={(e) => { e.preventDefault(); decide(payModal.id, 'paid', { paymentReference: payRef, note: payNote }); }} className="xp-stack">
          <Input label="Payment Reference" placeholder="BANK-TXN-... or Payroll batch" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
          <Input label="Notes (optional)" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button type="submit">Confirm Paid</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function IntelligencePage() {
  const { showToast } = useAuth();
  const [period, setPeriod] = useState(''); // '' = All Time, 'YYYY-MM' = specific month
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async (targetPeriod = period) => {
    setLoading(true);
    try {
      const qs = targetPeriod ? `?period=${targetPeriod}` : '';
      const r = await api.get(`/api/v1/hrms/intelligence/summary${qs}`);
      if (r.data?.success) setMetrics(r.data.metrics || null);
      else showToast(r.data?.message || 'Failed to load analytics.', 'error');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load analytics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(period); }, [period]);

  const maxDept = Math.max(1, ...(metrics?.byDepartment || []).map((d) => d.count));
  const statCov = metrics?.statutoryCoverage || { CPF: 0, SDL: 0, SHG: 0 };

  const handleExport = () => {
    if (!metrics) return;
    exportToExcel({
      sheetName: 'Intelligence',
      fileName: `workforce_intelligence_${period || 'all'}.xlsx`,
      columns: [
        { header: 'Metric', key: 'metric', width: 32 },
        { header: 'Value', key: 'value', width: 20 },
      ],
      rows: [
        { metric: 'Period', value: period || 'All Time' },
        { metric: 'Active Headcount', value: metrics.activeHeadcount },
        { metric: 'Probation Count', value: metrics.probationCount },
        { metric: 'Logged Hours (Web + Mobile)', value: metrics.totalLoggedHours },
        { metric: 'Total OT Hours', value: metrics.totalOtHours },
        { metric: 'Flagged Attendance / Open Sessions', value: metrics.flaggedAttendanceCount },
        { metric: 'Pending Leave Requests', value: metrics.pendingLeaveCount },
        { metric: 'Approved Leave Days', value: metrics.approvedLeaveDays },
        { metric: 'Emergency Leave Count', value: metrics.emergencyLeaveCount },
        { metric: 'Pending Claims (SGD)', value: metrics.pendingClaimsAmount },
        { metric: 'Approved Claims (SGD)', value: metrics.approvedClaimsAmount },
        { metric: 'Paid Claims (SGD)', value: metrics.paidClaimsAmount },
        { metric: 'Gross Payroll (SGD)', value: metrics.totalGrossPayroll },
        { metric: 'Net Payroll Liability (SGD)', value: metrics.totalPayrollLiability },
        { metric: 'Payroll Paid (SGD)', value: metrics.totalPayrollPaid },
        { metric: 'Outstanding Payroll (SGD)', value: metrics.outstandingPayroll },
        { metric: 'Employer Total Cost (SGD)', value: metrics.totalEmployerCost },
        { metric: 'Timesheets Locked', value: metrics.timesheetsLocked },
        { metric: 'Active Sites', value: metrics.totalSites },
        { metric: 'Assigned Employees on Sites', value: metrics.assignedEmployeesCount },
      ],
    });
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Workforce Intelligence</h1>
          <p>Live management analytics across headcount, attendance, sites, leave, claims, timesheets, and payroll.</p>
        </div>
        <div className="xp-row" style={{ flexWrap: 'wrap' }}>
          <div style={{ width: 168 }}>
            <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
          </div>
          {period && (
            <Button variant="ghost" size="sm" onClick={() => setPeriod('')}>All Time</Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={!metrics}>
            <Download size={14} /> Export
          </Button>
          <Button variant="secondary" size="sm" onClick={() => load(period)} loading={loading}>
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Active Headcount</div>
            <div className="xp-kpi-val">{metrics?.activeHeadcount ?? 0}</div>
            <div className="xp-kpi-sub">{metrics?.probationCount ?? 0} on probation</div>
          </div>
          <div className="xp-kpi-icon"><BarChart3 size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Logged Hours</div>
            <div className="xp-kpi-val">{metrics?.totalLoggedHours ?? 0}h</div>
            <div className="xp-kpi-sub">Web + mobile combined</div>
          </div>
          <div className="xp-kpi-icon"><TrendingUp size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Actual OT Hours</div>
            <div className="xp-kpi-val">{metrics?.totalOtHours ?? 0}h</div>
            <div className="xp-kpi-sub">{metrics?.timesheetsLocked ?? 0} locked timesheet(s)</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Outstanding Payroll</div>
            <div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {Number(metrics?.outstandingPayroll ?? 0).toFixed(2)}</div>
            <div className="xp-kpi-sub">Paid: SGD {Number(metrics?.totalPayrollPaid ?? 0).toFixed(2)}</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#fef2f2', color: '#b91c1c' }}><Receipt size={20} /></div>
        </div>
      </div>

      {/* Action Queues Drill-down */}
      <div className="xp-grid-4">
        <Link to="/dashboard/approvals?tab=leave" className="xp-card" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="xp-row-between">
            <span className="xp-muted">Pending Leave</span>
            <Badge tone={(metrics?.pendingLeaveCount || 0) > 0 ? 'warning' : 'success'}>{metrics?.pendingLeaveCount ?? 0}</Badge>
          </div>
          <div className="xp-muted" style={{ fontSize: 12, marginTop: 6 }}>
            {metrics?.approvedLeaveDays ?? 0}d approved · {metrics?.emergencyLeaveCount ?? 0} emergency
          </div>
        </Link>
        <Link to="/dashboard/approvals?tab=claims" className="xp-card" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="xp-row-between">
            <span className="xp-muted">Pending Claims</span>
            <Badge tone={(metrics?.pendingClaimsCount || 0) > 0 ? 'warning' : 'success'}>{metrics?.pendingClaimsCount ?? 0}</Badge>
          </div>
          <div className="xp-muted" style={{ fontSize: 12, marginTop: 6 }}>
            SGD {Number(metrics?.pendingClaimsAmount ?? 0).toFixed(2)} awaiting review
          </div>
        </Link>
        <Link to="/dashboard/attendance" className="xp-card" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="xp-row-between">
            <span className="xp-muted">Attendance Alerts</span>
            <Badge tone={(metrics?.flaggedAttendanceCount || 0) > 0 ? 'danger' : 'success'}>{metrics?.flaggedAttendanceCount ?? 0}</Badge>
          </div>
          <div className="xp-muted" style={{ fontSize: 12, marginTop: 6 }}>
            Flagged events / open check-ins
          </div>
        </Link>
        <Link to="/dashboard/statutory-rates" className="xp-card" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="xp-row-between">
            <span className="xp-muted">SG Rate Coverage</span>
            <Badge tone={statCov.CPF > 0 && statCov.SDL > 0 ? 'success' : 'warning'}>
              CPF {statCov.CPF} · SDL {statCov.SDL} · SHG {statCov.SHG}
            </Badge>
          </div>
          <div className="xp-muted" style={{ fontSize: 12, marginTop: 6 }}>
            {metrics?.expiringDocsCount ?? 0} doc(s) expiring within 90d
          </div>
        </Link>
      </div>

      <div className="xp-grid-2">
        {/* Department Breakdown */}
        <Card title="Headcount by Department" subtitle="Live distribution across teams" action={<Link to="/dashboard/departments" className="xp-auth-link">Manage</Link>}>
          <div className="xp-stack" style={{ gap: 12 }}>
            {(metrics?.byDepartment || []).map((d) => (
              <div key={d.department}>
                <div className="xp-row-between" style={{ fontSize: 13, marginBottom: 4 }}>
                  <strong>{d.department}</strong>
                  <span className="xp-muted">{d.count} member(s)</span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(8, Math.round((d.count / maxDept) * 100))}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #026ce7, #38bdf8)',
                      borderRadius: 999,
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
              </div>
            ))}
            {(!metrics?.byDepartment || metrics.byDepartment.length === 0) && (
              <span className="xp-muted">No department data available.</span>
            )}
          </div>
        </Card>

        {/* Site Coverage */}
        <Card title="Site Allocation Coverage" subtitle={`${metrics?.assignedEmployeesCount ?? 0} unique employee(s) assigned across ${metrics?.totalSites ?? 0} site(s)`} action={<Link to="/dashboard/employees" className="xp-auth-link">Assign</Link>}>
          <div className="xp-stack" style={{ gap: 10 }}>
            {(metrics?.bySite || []).map((s) => (
              <div key={s.id} className="xp-row-between" style={{ padding: '8px 10px', borderRadius: 10, background: '#f8fafc', fontSize: 13 }}>
                <div className="xp-row" style={{ gap: 8 }}>
                  <MapPin size={15} color="#026ce7" />
                  <strong>{s.name}</strong>
                </div>
                <div className="xp-row" style={{ gap: 6 }}>
                  <Badge tone="neutral">{s.mode} · {s.radiusM}m</Badge>
                  <Badge tone={s.assignedCount > 0 ? 'primary' : 'warning'}>{s.assignedCount} assigned</Badge>
                </div>
              </div>
            ))}
            {(!metrics?.bySite || metrics.bySite.length === 0) && (
              <span className="xp-muted">No sites configured yet.</span>
            )}
          </div>
        </Card>
      </div>

      <div className="xp-grid-2">
        {/* Payroll & Claims */}
        <Card title="Payroll & Claims Financial Summary" subtitle={period ? `Period: ${period}` : 'All recorded periods'} action={<Link to="/dashboard/payroll" className="xp-auth-link">Open Payroll</Link>}>
          <div className="xp-stack" style={{ gap: 8, fontSize: 13.5 }}>
            <div className="xp-row-between"><span className="xp-muted">Gross Payroll</span><strong>SGD {Number(metrics?.totalGrossPayroll ?? 0).toFixed(2)}</strong></div>
            <div className="xp-row-between"><span className="xp-muted">Net Payroll Liability</span><strong>SGD {Number(metrics?.totalPayrollLiability ?? 0).toFixed(2)}</strong></div>
            <div className="xp-row-between"><span className="xp-muted">Total Employer Cost</span><strong>SGD {Number(metrics?.totalEmployerCost ?? 0).toFixed(2)}</strong></div>
            <div className="xp-row-between" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
              <span className="xp-muted">Claims (Pending / Approved / Paid)</span>
              <span>
                SGD {Number(metrics?.pendingClaimsAmount ?? 0).toFixed(0)} / {Number(metrics?.approvedClaimsAmount ?? 0).toFixed(0)} / <strong>{Number(metrics?.paidClaimsAmount ?? 0).toFixed(0)}</strong>
              </span>
            </div>
          </div>
        </Card>

        {/* Timesheet Pipeline */}
        <Card title="Timesheet Approval Pipeline" subtitle={period ? `Period: ${period}` : 'All recorded periods'} action={<Link to="/dashboard/timesheet" className="xp-auth-link">Open Timesheets</Link>}>
          <div className="xp-grid-3">
            <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', textAlign: 'center' }}>
              <div className="xp-muted" style={{ fontSize: 12 }}>Draft</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{metrics?.timesheetsDraft ?? 0}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: '#eff6ff', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#026ce7' }}>In Review</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: '#026ce7', marginTop: 4 }}>{metrics?.timesheetsPending ?? 0}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: '#ecfdf5', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#059669' }}>Locked</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: '#059669', marginTop: 4 }}>{metrics?.timesheetsLocked ?? 0}</div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
