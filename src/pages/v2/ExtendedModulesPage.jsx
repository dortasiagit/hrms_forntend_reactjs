import React, { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck, Receipt, TrendingUp, Plus } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Input } from '../../components/ui/UIKit.jsx';

export function SupervisorsPage() {
  const { showToast } = useAuth();
  const [supervisors, setSupervisors] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', clientName: '', projectCode: '', assignedWorkerIds: '' });

  const load = () => api.get('/api/v1/hrms/supervisors').then((r) => setSupervisors(r.data?.supervisors || []));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    const workers = form.assignedWorkerIds.split(',').map((s) => s.trim()).filter(Boolean);
    const res = await api.post('/api/v1/hrms/supervisors', { ...form, assignedWorkerIds: workers });
    if (res.data?.success) {
      showToast('External client supervisor account created.', 'success');
      setOpen(false);
      load();
    } else showToast(res.data?.message || 'Failed.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>External Client Supervisors</h1>
          <p>Scoped mobile access inside the same React Native app — zero access to salary, bank, or personal docs.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Invite Supervisor</Button>
      </div>
      <Card>
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead><tr><th>Name</th><th>Email</th><th>Client / Project</th><th>Assigned Workers</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {supervisors.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.supervisor_name}</strong></td>
                  <td>{s.supervisor_email}</td>
                  <td>{s.client_name} {s.project_code ? `(${s.project_code})` : ''}</td>
                  <td>{Array.isArray(s.assigned_worker_ids) && s.assigned_worker_ids.length ? s.assigned_worker_ids.join(', ') : 'All site workers'}</td>
                  <td><Badge tone={s.is_active ? 'success' : 'danger'}>{s.is_active ? 'Active' : 'Revoked'}</Badge></td>
                  <td>{s.is_active && <Button size="sm" variant="danger" onClick={async () => { await api.post(`/api/v1/hrms/supervisors/${s.id}/revoke`); load(); }}>Revoke</Button>}</td>
                </tr>
              ))}
              {supervisors.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No external supervisors created yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <Drawer open={open} onClose={() => setOpen(false)} title="Invite External Supervisor">
        <form onSubmit={create} className="xp-stack">
          <Input label="Supervisor Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input label="Client Name" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} required />
          <Input label="Project Code" value={form.projectCode} onChange={(e) => setForm({ ...form, projectCode: e.target.value })} />
          <Input label="Assigned Worker IDs (comma separated)" placeholder="EMP-002, EMP-003" value={form.assignedWorkerIds} onChange={(e) => setForm({ ...form, assignedWorkerIds: e.target.value })} />
          <Button type="submit" fullWidth>Create Scoped Supervisor</Button>
        </form>
      </Drawer>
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
