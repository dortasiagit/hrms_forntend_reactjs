import React, { useEffect, useState } from 'react';
import { Calculator, DollarSign, Edit3 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Modal } from '../../components/ui/UIKit.jsx';

export default function PayrollPage() {
  const { showToast } = useAuth();
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [items, setItems] = useState([]);
  const [paynoteLog, setPaynoteLog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [overrideModal, setOverrideModal] = useState(null);
  const [overrideAmount, setOverrideAmount] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  const load = async () => {
    const [iRes, pRes] = await Promise.all([
      api.get(`/api/v1/hrms/payroll/items?period=${period}`),
      api.get('/api/v1/hrms/paynote/exchange-log').catch(() => ({ data: { entries: [] } })),
    ]);
    setItems(iRes.data?.items || []);
    setPaynoteLog(pRes.data?.entries || []);
  };
  useEffect(() => { load(); }, [period]);

  const calculate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/api/v1/hrms/payroll/runs/calculate', { periodMonth: period });
      if (res.data?.success) {
        showToast(`Payroll calculated for ${period}.`, 'success');
        load();
      } else showToast(res.data?.message || 'Calculation failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    const res = await api.post(`/api/v1/hrms/payroll/items/${payModal.id}/payments`, {
      amount: Number(payAmount),
      paymentReference: payRef,
    });
    if (res.data?.success) {
      showToast(`Payment recorded. Status: ${res.data.item.payment_status}`, 'success');
      setPayModal(null);
      setPayAmount('');
      setPayRef('');
      load();
    } else showToast(res.data?.message || 'Payment failed.', 'error');
  };

  const saveOverride = async (e) => {
    e.preventDefault();
    const res = await api.post(`/api/v1/hrms/payroll/items/${overrideModal.id}/override`, {
      overrideAmount: Number(overrideAmount),
      reason: overrideReason,
    });
    if (res.data?.success) {
      showToast('Audited override saved.', 'success');
      setOverrideModal(null);
      setOverrideAmount('');
      setOverrideReason('');
      load();
    } else showToast(res.data?.message || 'Override failed.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Payroll & Partial Payments</h1>
          <p>Server-side calculation, audited manual overrides, unpaid/partial/paid tracking, and payslip release gate.</p>
        </div>
        <div className="xp-row">
          <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ width: 170 }} />
          <Button onClick={calculate} loading={loading}><Calculator size={15} /> Calculate Run</Button>
        </div>
      </div>

      <Card title={`Payroll Items (${period})`}>
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Gross</th>
                <th>Emp CPF / SHG</th>
                <th>Er CPF / Levy / SDL</th>
                <th>Employer Cost</th>
                <th>Net Payable</th>
                <th>Paid / Balance</th>
                <th>Flags / Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.employee_name || p.employee_id}</strong><div className="xp-muted" style={{ fontSize: 11 }}>{p.residency_snapshot || '—'}</div></td>
                  <td>SGD {Number(p.gross_earnings || p.basic_salary).toFixed(2)}</td>
                  <td>{Number(p.employee_cpf || 0).toFixed(2)} / {Number(p.shg_deduction || 0).toFixed(2)}</td>
                  <td>{Number(p.employer_cpf || 0).toFixed(2)} / {Number(p.foreign_worker_levy || 0).toFixed(2)} / {Number(p.employer_sdl || 0).toFixed(2)}</td>
                  <td><strong>SGD {Number(p.employer_payroll_cost || 0).toFixed(2)}</strong></td>
                  <td><strong>SGD {Number(p.net_payable).toFixed(2)}</strong>{p.override_amount != null && <div className="xp-muted" style={{ fontSize: 11 }}>Overridden</div>}</td>
                  <td>{Number(p.paid_amount).toFixed(2)} / {Number(p.outstanding_balance).toFixed(2)}</td>
                  <td>
                    <div className="xp-stack" style={{ gap: 4 }}>
                      <Badge tone={p.payment_status === 'paid' ? 'success' : p.payment_status === 'partial' ? 'warning' : 'neutral'}>{p.payment_status}</Badge>
                      {Array.isArray(p.statutory_flags) && p.statutory_flags.length > 0 && (
                        <Badge tone="danger">{p.statutory_flags.length} flag(s)</Badge>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="xp-row" style={{ gap: 6 }}>
                      <Button size="sm" variant="secondary" onClick={() => { setOverrideModal(p); setOverrideAmount(String(p.net_payable)); }}>
                        <Edit3 size={13} /> Override
                      </Button>
                      {p.payment_status !== 'paid' && (
                        <Button size="sm" onClick={() => { setPayModal(p); setPayAmount(String(p.outstanding_balance)); }}>
                          <DollarSign size={13} /> Pay
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={9} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>Click &ldquo;Calculate Run&rdquo; to generate payroll items for this month.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Paynote Data Exchange Log" subtitle="Minimal idempotent commercial handoff queue (no raw personal docs or biometrics).">
        <div className="xp-stack" style={{ gap: 8 }}>
          {paynoteLog.slice(0, 8).map((e) => (
            <div key={e.id} className="xp-row-between" style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
              <div className="xp-row"><Badge tone="primary">{e.source_type}</Badge><span>rev {e.revision}</span></div>
              <Badge tone="warning">{e.status}</Badge>
            </div>
          ))}
          {paynoteLog.length === 0 && <span className="xp-muted">No Paynote exchange events queued yet.</span>}
        </div>
      </Card>

      <Modal open={Boolean(payModal)} onClose={() => setPayModal(null)} title="Record Salary Payment" subtitle={`Outstanding balance: SGD ${payModal?.outstanding_balance || 0}`}>
        <form onSubmit={recordPayment} className="xp-stack">
          <Input type="number" step="0.01" label="Amount (SGD)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
          <Input label="Payment Reference" placeholder="BANK-TXN-..." value={payRef} onChange={(e) => setPayRef(e.target.value)} />
          <Button type="submit" fullWidth>Record Payment</Button>
        </form>
      </Modal>

      <Modal open={Boolean(overrideModal)} onClose={() => setOverrideModal(null)} title="Audited Payroll Override" subtitle={`Original calculated net: SGD ${overrideModal?.calculated_net || 0}`}>
        <form onSubmit={saveOverride} className="xp-stack">
          <Input type="number" step="0.01" label="Revised Net Payable (SGD)" value={overrideAmount} onChange={(e) => setOverrideAmount(e.target.value)} required />
          <Input label="Reason (mandatory for audit)" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} required />
          <Button type="submit" fullWidth>Save Override</Button>
        </form>
      </Modal>
    </div>
  );
}
