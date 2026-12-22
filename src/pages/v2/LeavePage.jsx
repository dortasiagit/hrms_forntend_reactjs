import React, { useEffect, useState } from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Input, Select } from '../../components/ui/UIKit.jsx';

export default function LeavePage() {
  const { showToast } = useAuth();
  const [requests, setRequests] = useState([]);
  const [balances, setBalances] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    employeeId: 'EMP-001',
    leaveType: 'annual',
    isEmergency: false,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  const load = async () => {
    const [rRes, bRes] = await Promise.all([
      api.get('/api/v1/hrms/leave/requests'),
      api.get('/api/v1/hrms/leave/balances'),
    ]);
    setRequests(rRes.data?.requests || []);
    setBalances(bRes.data?.balances || []);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/hrms/leave/requests', form);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to apply leave.', 'error');
    showToast('Leave request submitted.', 'success');
    setOpen(false);
    load();
  };

  const decide = async (id, decision, excessTreatment) => {
    const res = await api.post(`/api/v1/hrms/leave/requests/${id}/decide`, { decision, excessTreatment });
    if (res.data?.success) {
      showToast(`Leave ${decision}.`, 'success');
      load();
    } else showToast(res.data?.message || 'Action failed.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Leave & Emergency Leave</h1>
          <p>Emergency leave auto-deducts available annual leave; any excess waits for HR paid/unpaid decision.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Apply Leave</Button>
      </div>

      <div className="xp-grid-3">
        {balances.map((b) => (
          <Card key={b.id}>
            <div className="xp-row-between">
              <strong>{b.employee_name || b.employee_id}</strong>
              <Badge tone="primary">{b.leave_type}</Badge>
            </div>
            <div className="xp-muted" style={{ marginTop: 8 }}>
              Entitlement: {b.entitlement_days} · Taken: {b.taken_days} · <strong>Available: {b.available_days}</strong>
            </div>
          </Card>
        ))}
      </div>

      <Card title="Leave Requests">
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Days</th>
                <th>Annual Deducted / Excess</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.employee_name || l.employee_id}</strong></td>
                  <td>{l.is_emergency ? <Badge tone="danger"><AlertTriangle size={12} /> Emergency</Badge> : <Badge tone="neutral">{l.leave_type}</Badge>}</td>
                  <td>{String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)}</td>
                  <td>{l.total_days}</td>
                  <td>{l.annual_deducted_days} deducted / {l.excess_days} excess {l.excess_treatment !== 'none' ? `(${l.excess_treatment})` : ''}</td>
                  <td><Badge tone={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>{l.status}</Badge></td>
                  <td>
                    <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {l.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => decide(l.id, 'approved')}>Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => decide(l.id, 'rejected')}>Reject</Button>
                        </>
                      )}
                      {l.status === 'approved' && l.excess_treatment === 'pending_hr' && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => decide(l.id, 'approved', 'paid')}>Mark Paid</Button>
                          <Button size="sm" variant="secondary" onClick={() => decide(l.id, 'approved', 'unpaid')}>Mark Unpaid</Button>
                        </>
                      )}
                      {l.status === 'approved' && (
                        <Button size="sm" variant="ghost" onClick={() => decide(l.id, 'cancelled')}>Cancel & Restore</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No leave requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Drawer open={open} onClose={() => setOpen(false)} title="Apply Leave">
        <form onSubmit={submit} className="xp-stack">
          <Input label="Employee ID" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} required />
          <label className="xp-row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={form.isEmergency} onChange={(e) => setForm({ ...form, isEmergency: e.target.checked })} />
            <span>Emergency Leave (no fixed limit; auto-deducts annual balance first)</span>
          </label>
          {!form.isEmergency && (
            <Select label="Leave Type" value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} options={['annual', 'medical', 'hospitalisation', 'childcare', 'parental', 'unpaid']} />
          )}
          <div className="xp-grid-2">
            <Input type="date" label="Start Date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
            <Input type="date" label="End Date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
          </div>
          <Input label="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <Button type="submit" fullWidth size="lg">Submit Leave Request</Button>
        </form>
      </Drawer>
    </div>
  );
}
