import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, AlertTriangle, Send, Bell, CheckCircle2, CalendarCheck, ArrowRight } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Input, Select, Avatar } from '../../components/ui/UIKit.jsx';

const FLOW_STEPS = [
  { icon: Send, title: '1. Apply Leave', desc: 'Select employee, type & dates' },
  { icon: Bell, title: '2. HR Notified', desc: 'Sent to Approvals queue + alert' },
  { icon: CheckCircle2, title: '3. HR Decision', desc: 'Approve, reject, or classify excess' },
  { icon: CalendarCheck, title: '4. Synced', desc: 'Balance, attendance & audit updated' },
];

export default function LeavePage() {
  const { showToast, user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [balances, setBalances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    leaveType: 'annual',
    isEmergency: false,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  const load = async () => {
    const [rRes, bRes, eRes] = await Promise.all([
      api.get('/api/v1/hrms/leave/requests'),
      api.get('/api/v1/hrms/leave/balances'),
      api.get('/api/v1/hrms/employees').catch(() => ({ data: { employees: [] } })),
    ]);
    const empList = eRes.data?.employees || [];
    setRequests(rRes.data?.requests || []);
    setBalances(bRes.data?.balances || []);
    setEmployees(empList);
    setForm((prev) => ({
      ...prev,
      employeeId: prev.employeeId || empList[0]?.id || 'EMP-001',
    }));
  };
  useEffect(() => { load(); }, []);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === form.employeeId) || null,
    [employees, form.employeeId]
  );

  const selectedAnnualBalance = useMemo(
    () =>
      balances.find(
        (b) => b.employee_id === form.employeeId && String(b.leave_type).toLowerCase() === 'annual'
      ) || null,
    [balances, form.employeeId]
  );

  const calculatedDays = useMemo(() => {
    if (!form.startDate || !form.endDate) return 0;
    const diff = Math.round((new Date(form.endDate) - new Date(form.startDate)) / 86400000) + 1;
    return diff > 0 ? diff : 0;
  }, [form.startDate, form.endDate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.employeeId) return showToast('Please select an employee.', 'error');
    if (calculatedDays <= 0) return showToast('End date must be on or after start date.', 'error');
    setSubmitting(true);
    try {
      const res = await api.post('/api/v1/hrms/leave/requests', {
        ...form,
        totalDays: calculatedDays,
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to apply leave.', 'error');
      showToast('Leave submitted & routed to HR Approvals queue + notification sent!', 'success');
      setOpen(false);
      setForm((prev) => ({ ...prev, reason: '', isEmergency: false }));
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to apply leave.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const decide = async (id, decision, excessTreatment) => {
    const res = await api.post(`/api/v1/hrms/leave/requests/${id}/decide`, { decision, excessTreatment });
    if (res.data?.success) {
      showToast(`Leave ${decision}. Employee notified & balance updated.`, 'success');
      load();
    } else showToast(res.data?.message || 'Action failed.', 'error');
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Leave &amp; Emergency Leave</h1>
          <p>Emergency leave auto-deducts available annual leave; any excess waits for HR paid/unpaid decision.</p>
        </div>
        <div className="xp-row">
          <Link to="/dashboard/approvals?tab=leave" className="xp-btn xp-btn--secondary xp-btn--sm">
            HR Approvals Queue {pendingCount > 0 ? `(${pendingCount})` : ''}
          </Link>
          <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> Apply Leave</Button>
        </div>
      </div>

      {/* Visual Leave Approval Flow */}
      <Card title="Leave Request Flow" subtitle="Where every leave request goes after submission">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
          {FLOW_STEPS.map((step, i) => (
            <div
              key={step.title}
              style={{
                position: 'relative',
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
              {i < FLOW_STEPS.length - 1 && (
                <ArrowRight size={14} color="#94a3b8" style={{ flexShrink: 0 }} />
              )}
            </div>
          ))}
        </div>
      </Card>

      {balances.length > 0 && (
        <div className="xp-grid-3">
          {balances.map((b) => (
            <Card key={b.id}>
              <div className="xp-row-between">
                <strong>{b.employee_name || b.employee_id}</strong>
                <Badge tone="primary">{b.leave_type}</Badge>
              </div>
              <div className="xp-muted" style={{ marginTop: 8 }}>
                Entitlement: {b.entitlement_days} · Taken: {b.taken_days} · Pending: {b.pending_days || 0} ·{' '}
                <strong>Available: {b.available_days}</strong>
              </div>
            </Card>
          ))}
        </div>
      )}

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
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((l) => (
                <tr key={l.id}>
                  <td>
                    <strong>{l.employee_name || l.employee_id}</strong>
                    <div className="xp-muted" style={{ fontSize: 11.5 }}>{l.employee_id}</div>
                  </td>
                  <td>{l.is_emergency ? <Badge tone="danger"><AlertTriangle size={12} /> Emergency</Badge> : <Badge tone="neutral">{l.leave_type}</Badge>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{String(l.start_date).slice(0, 10)} → {String(l.end_date).slice(0, 10)}</td>
                  <td>{l.total_days}</td>
                  <td>{l.annual_deducted_days} deducted / {l.excess_days} excess {l.excess_treatment !== 'none' ? `(${l.excess_treatment})` : ''}</td>
                  <td style={{ maxWidth: 180 }}>{l.reason || '—'}</td>
                  <td><Badge tone={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'danger' : 'warning'}>{l.status}</Badge></td>
                  <td>
                    <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {user?.isAdmin && l.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => decide(l.id, 'approved')}>Approve</Button>
                          <Button size="sm" variant="danger" onClick={() => decide(l.id, 'rejected')}>Reject</Button>
                        </>
                      )}
                      {user?.isAdmin && l.status === 'approved' && l.excess_treatment === 'pending_hr' && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => decide(l.id, 'approved', 'paid')}>Mark Paid</Button>
                          <Button size="sm" variant="secondary" onClick={() => decide(l.id, 'approved', 'unpaid')}>Mark Unpaid</Button>
                        </>
                      )}
                      {user?.isAdmin && l.status === 'approved' && (
                        <Button size="sm" variant="ghost" onClick={() => decide(l.id, 'cancelled')}>Cancel &amp; Restore</Button>
                      )}
                      {!user?.isAdmin && l.status === 'pending' && (
                        <span className="xp-muted" style={{ fontSize: 12 }}>Awaiting HR review</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No leave requests yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Drawer open={open} onClose={() => setOpen(false)} title="Apply Leave" subtitle="Request routes directly to HR Approvals with an instant alert.">
        <form onSubmit={submit} className="xp-stack">
          <Select
            id="leaveEmp"
            label="Employee"
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
            options={
              employees.length > 0
                ? employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.name} (${emp.id}) · ${emp.department || 'Unassigned'}`,
                  }))
                : [{ value: 'EMP-001', label: 'Administrator (EMP-001)' }]
            }
            required
          />

          {selectedEmployee && (
            <div
              className="xp-row-between"
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid rgba(15, 23, 42, 0.06)',
              }}
            >
              <div className="xp-row" style={{ gap: 10 }}>
                <Avatar name={selectedEmployee.name} src={selectedEmployee.avatar} size={34} />
                <div>
                  <strong style={{ display: 'block', fontSize: 13 }}>{selectedEmployee.name}</strong>
                  <span className="xp-muted" style={{ fontSize: 11.5 }}>
                    {selectedEmployee.role || 'Employee'} ·{' '}
                    {(selectedEmployee.assignedSites || []).map((s) => s.name).join(', ') || 'No site assigned'}
                  </span>
                </div>
              </div>
              {selectedAnnualBalance && (
                <Badge tone="primary">{selectedAnnualBalance.available_days}d annual left</Badge>
              )}
            </div>
          )}

          <label className="xp-row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={form.isEmergency} onChange={(e) => setForm({ ...form, isEmergency: e.target.checked })} />
            <span>Emergency Leave (no fixed limit; auto-deducts annual balance first)</span>
          </label>
          {!form.isEmergency && (
            <Select
              label="Leave Type"
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
              options={['annual', 'medical', 'hospitalisation', 'childcare', 'parental', 'unpaid']}
            />
          )}
          <div className="xp-grid-2">
            <Input type="date" label="Start Date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
            <Input type="date" label="End Date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
          </div>
          <div className="xp-muted" style={{ fontSize: 12.5 }}>
            Total duration: <strong>{calculatedDays} day(s)</strong> · Next step: <strong>HR Approvals Queue</strong>
          </div>
          <Input label="Reason" placeholder="Optional note for HR approval" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <Button type="submit" fullWidth size="lg" loading={submitting}>Submit Leave Request</Button>
        </form>
      </Drawer>
    </div>
  );
}
