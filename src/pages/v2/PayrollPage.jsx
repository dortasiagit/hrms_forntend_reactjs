import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  DollarSign,
  Edit3,
  CheckCircle2,
  Lock,
  Unlock,
  Eye,
  FileCheck2,
  Download,
  ArrowRight,
  AlertTriangle,
  Wallet,
  Scale,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Modal, Drawer } from '../../components/ui/UIKit.jsx';
import { exportToExcel } from '../../utils/exportExcel.js';

const FLOW_STEPS = [
  { icon: Calculator, title: '1. Calculate Run', desc: 'Salary + OT + claims − unpaid/CPF' },
  { icon: AlertTriangle, title: '2. Review Flags', desc: 'Verify rates & optional override' },
  { icon: Lock, title: '3. Approve & Lock', desc: 'Freeze run & queue Paynote sync' },
  { icon: DollarSign, title: '4. Pay Salary', desc: 'Record partial or full payments' },
  { icon: FileCheck2, title: '5. Release Slip', desc: 'Payslip unlocked when paid' },
];

const RUN_TONES = {
  calculated: 'primary',
  approved: 'success',
  locked: 'success',
};

export default function PayrollPage() {
  const { showToast, user } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [run, setRun] = useState(null);
  const [items, setItems] = useState([]);
  const [paynoteLog, setPaynoteLog] = useState([]);
  const [loading, setLoading] = useState(false);

  // Payment modal
  const [payModal, setPayModal] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Override modal
  const [overrideModal, setOverrideModal] = useState(null);
  const [overrideAmount, setOverrideAmount] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  // Reopen modal
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  // Item Details Drawer
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = async () => {
    try {
      const [iRes, pRes] = await Promise.all([
        api.get(`/api/v1/hrms/payroll/items?period=${period}`),
        api.get('/api/v1/hrms/paynote/exchange-log').catch(() => ({ data: { entries: [] } })),
      ]);
      setItems(iRes.data?.items || []);
      setRun(iRes.data?.run || null);
      setPaynoteLog(pRes.data?.entries || []);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load payroll.', 'error');
    }
  };
  useEffect(() => { load(); }, [period]);

  const totals = useMemo(() => {
    return items.reduce(
      (acc, p) => ({
        gross: acc.gross + Number(p.gross_earnings || p.basic_salary || 0),
        net: acc.net + Number(p.net_payable || 0),
        paid: acc.paid + Number(p.paid_amount || 0),
        balance: acc.balance + Number(p.outstanding_balance || 0),
        employerCost: acc.employerCost + Number(p.employer_payroll_cost || 0),
        flags: acc.flags + (Array.isArray(p.statutory_flags) && p.statutory_flags.length > 0 ? 1 : 0),
      }),
      { gross: 0, net: 0, paid: 0, balance: 0, employerCost: 0, flags: 0 }
    );
  }, [items]);

  const calculate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/api/v1/hrms/payroll/runs/calculate', { periodMonth: period });
      if (res.data?.success) {
        showToast(`Payroll calculated for ${period} (${res.data.items?.length || 0} employees).`, 'success');
        load();
      } else {
        showToast(res.data?.message || 'Calculation failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Calculation failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const transitionRun = async (action, reason) => {
    try {
      const res = await api.post(`/api/v1/hrms/payroll/runs/${period}/transition`, {
        action,
        ...(reason ? { reason } : {}),
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Action failed.', 'error');
      showToast(`Payroll run updated to "${res.data.run.status}".`, 'success');
      setReopenOpen(false);
      setReopenReason('');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Action failed.', 'error');
    }
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    setSavingPay(true);
    try {
      const res = await api.post(`/api/v1/hrms/payroll/items/${payModal.id}/payments`, {
        amount: Number(payAmount),
        paymentDate: payDate,
        paymentReference: payRef,
        notes: payNotes,
      });
      if (res.data?.success) {
        showToast(`Payment recorded. Status: ${res.data.item.payment_status}`, 'success');
        setPayModal(null);
        setPayAmount('');
        setPayRef('');
        setPayNotes('');
        load();
      } else {
        showToast(res.data?.message || 'Payment failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Payment failed.', 'error');
    } finally {
      setSavingPay(false);
    }
  };

  const saveOverride = async (e) => {
    e.preventDefault();
    setSavingOverride(true);
    try {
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
      } else {
        showToast(res.data?.message || 'Override failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Override failed.', 'error');
    } finally {
      setSavingOverride(false);
    }
  };

  const toggleRelease = async (item) => {
    try {
      const next = !item.payslip_released;
      const res = await api.post(`/api/v1/hrms/payroll/items/${item.id}/release`, { release: next });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed.', 'error');
      showToast(next ? 'Payslip released to employee.' : 'Payslip hidden.', 'success');
      load();
      if (detailData?.item?.id === item.id) {
        setDetailData((prev) => (prev ? { ...prev, item: { ...prev.item, ...res.data.item } } : prev));
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed.', 'error');
    }
  };

  const openDetails = async (p) => {
    setDetailData({ item: p, payments: [] });
    setLoadingDetail(true);
    try {
      const res = await api.get(`/api/v1/hrms/payroll/items/${p.id}/details`);
      if (res.data?.success) {
        setDetailData({ item: { ...p, ...res.data.item }, payments: res.data.payments || [] });
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleExport = () => {
    exportToExcel({
      sheetName: `Payroll_${period}`,
      fileName: `payroll_${period}.xlsx`,
      columns: [
        { header: 'Employee ID', key: 'employee_id', width: 14 },
        { header: 'Name', key: 'employee_name', width: 22 },
        { header: 'Residency', key: 'residency_snapshot', width: 16 },
        { header: 'Basic Salary', key: 'basic_salary', width: 14 },
        { header: 'Normal Hrs', key: 'normal_hours', width: 12 },
        { header: 'OT Hrs', key: 'ot_hours', width: 10 },
        { header: 'OT Pay', key: 'ot_pay', width: 12 },
        { header: 'Allowances', key: 'allowances', width: 12 },
        { header: 'Reimbursements', key: 'reimbursements', width: 14 },
        { header: 'Unpaid Days', key: 'unpaid_leave_days', width: 12 },
        { header: 'Unpaid Ded', key: 'unpaid_leave_deduction', width: 12 },
        { header: 'Gross Earnings', key: 'gross_earnings', width: 14 },
        { header: 'Emp CPF', key: 'employee_cpf', width: 12 },
        { header: 'SHG', key: 'shg_deduction', width: 10 },
        { header: 'Er CPF', key: 'employer_cpf', width: 12 },
        { header: 'FWL', key: 'foreign_worker_levy', width: 12 },
        { header: 'SDL', key: 'employer_sdl', width: 10 },
        { header: 'Employer Cost', key: 'employer_payroll_cost', width: 14 },
        { header: 'Net Payable', key: 'net_payable', width: 14 },
        { header: 'Paid Amount', key: 'paid_amount', width: 14 },
        { header: 'Outstanding', key: 'outstanding_balance', width: 14 },
        { header: 'Payment Status', key: 'payment_status', width: 14 },
      ],
      rows: items,
    });
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <div className="xp-row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0 }}>Payroll &amp; Partial Payments</h1>
            {run && <Badge tone={RUN_TONES[run.status] || 'neutral'}>Run: {run.status} (v{run.version})</Badge>}
          </div>
          <p>Server-side SG statutory calculation, audited overrides, run locking, partial payments, and payslip release.</p>
        </div>
        <div className="xp-row" style={{ flexWrap: 'wrap' }}>
          <div style={{ width: 165 }}>
            <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
          </div>
          <Link to="/dashboard/statutory-rates" className="xp-btn xp-btn--secondary xp-btn--sm">
            <Scale size={14} /> Rates
          </Link>
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={items.length === 0}>
            <Download size={14} /> Export
          </Button>
          {isAdmin && run?.status !== 'locked' && (
            <Button size="sm" onClick={calculate} loading={loading}>
              <Calculator size={15} /> Calculate Run
            </Button>
          )}
          {isAdmin && run?.status === 'calculated' && (
            <Button size="sm" variant="secondary" onClick={() => transitionRun('approve')}>
              <CheckCircle2 size={14} /> Approve Run
            </Button>
          )}
          {isAdmin && ['calculated', 'approved'].includes(run?.status) && (
            <Button size="sm" onClick={() => transitionRun('lock')}>
              <Lock size={14} /> Lock Run
            </Button>
          )}
          {isAdmin && run?.status === 'locked' && (
            <Button size="sm" variant="secondary" onClick={() => setReopenOpen(true)}>
              <Unlock size={14} /> Reopen
            </Button>
          )}
        </div>
      </div>

      {/* Visual Flow Banner */}
      <Card title="Payroll Processing Flow" subtitle="End-to-end monthly run with statutory flags & Paynote queue">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          {FLOW_STEPS.map((step, i) => (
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
              {i < FLOW_STEPS.length - 1 && <ArrowRight size={13} color="#94a3b8" style={{ flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      </Card>

      {/* Summary KPIs */}
      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Total Gross</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {totals.gross.toFixed(2)}</div></div>
          <div className="xp-kpi-icon"><Wallet size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Total Net Payable</div><div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {totals.net.toFixed(2)}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><DollarSign size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Paid / Outstanding</div>
            <div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {totals.paid.toFixed(0)}</div>
            <div className="xp-kpi-sub">Balance: SGD {totals.balance.toFixed(2)}</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><CheckCircle2 size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Employer Cost</div>
            <div className="xp-kpi-val" style={{ fontSize: 22 }}>SGD {totals.employerCost.toFixed(2)}</div>
            <div className="xp-kpi-sub">{totals.flags > 0 ? `${totals.flags} item(s) flagged` : 'No statutory flags'}</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: totals.flags > 0 ? '#fffbeb' : '#f1f5f9', color: totals.flags > 0 ? '#b45309' : '#475569' }}>
            <AlertTriangle size={20} />
          </div>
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
                <th>Status / Slip</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.employee_name || p.employee_id}</strong>
                    <div className="xp-muted" style={{ fontSize: 11 }}>{p.employee_id} · {p.residency_snapshot || 'No residency set'}</div>
                  </td>
                  <td>SGD {Number(p.gross_earnings || p.basic_salary).toFixed(2)}</td>
                  <td>{Number(p.employee_cpf || 0).toFixed(2)} / {Number(p.shg_deduction || 0).toFixed(2)}</td>
                  <td>{Number(p.employer_cpf || 0).toFixed(2)} / {Number(p.foreign_worker_levy || 0).toFixed(2)} / {Number(p.employer_sdl || 0).toFixed(2)}</td>
                  <td><strong>SGD {Number(p.employer_payroll_cost || 0).toFixed(2)}</strong></td>
                  <td>
                    <strong>SGD {Number(p.net_payable).toFixed(2)}</strong>
                    {p.override_amount != null && <div className="xp-muted" style={{ fontSize: 11 }}>Overridden</div>}
                  </td>
                  <td>{Number(p.paid_amount).toFixed(2)} / {Number(p.outstanding_balance).toFixed(2)}</td>
                  <td>
                    <div className="xp-stack" style={{ gap: 4 }}>
                      <Badge tone={p.payment_status === 'paid' ? 'success' : p.payment_status === 'partial' ? 'warning' : 'neutral'}>{p.payment_status}</Badge>
                      {p.payslip_released && <Badge tone="primary">Slip released</Badge>}
                      {Array.isArray(p.statutory_flags) && p.statutory_flags.length > 0 && (
                        <Badge tone="danger">{p.statutory_flags.length} flag(s)</Badge>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="xp-icon-btn" title="View full breakdown & payments" onClick={() => openDetails(p)}>
                        <Eye size={15} />
                      </button>
                      {isAdmin && run?.status !== 'locked' && (
                        <Button size="sm" variant="secondary" onClick={() => { setOverrideModal(p); setOverrideAmount(String(p.net_payable)); setOverrideReason(''); }}>
                          <Edit3 size={13} /> Override
                        </Button>
                      )}
                      {isAdmin && p.payment_status !== 'paid' && (
                        <Button size="sm" onClick={() => { setPayModal(p); setPayAmount(String(p.outstanding_balance)); setPayDate(new Date().toISOString().slice(0, 10)); setPayRef(''); setPayNotes(''); }}>
                          <DollarSign size={13} /> Pay
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>
                    Click <strong>Calculate Run</strong> to generate payroll items for <strong>{period}</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Paynote Data Exchange Log" subtitle="Minimal idempotent commercial handoff queue (no raw personal docs or biometrics).">
        <div className="xp-stack" style={{ gap: 8 }}>
          {paynoteLog.slice(0, 8).map((e) => (
            <div key={e.id} className="xp-row-between" style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
              <div className="xp-row"><Badge tone="primary">{e.source_type}</Badge><span>rev {e.revision}</span></div>
              <Badge tone={e.status === 'synced' ? 'success' : e.status === 'failed' ? 'danger' : 'warning'}>{e.status}</Badge>
            </div>
          ))}
          {paynoteLog.length === 0 && <span className="xp-muted">No Paynote exchange events queued yet.</span>}
        </div>
      </Card>

      {/* Record Payment Modal */}
      <Modal open={Boolean(payModal)} onClose={() => setPayModal(null)} title="Record Salary Payment" subtitle={`Outstanding balance: SGD ${Number(payModal?.outstanding_balance || 0).toFixed(2)}`}>
        <form onSubmit={recordPayment} className="xp-stack">
          <div className="xp-grid-2">
            <Input type="number" step="0.01" min="0.01" label="Amount (SGD)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
            <Input type="date" label="Payment Date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
          </div>
          <Input label="Payment Reference" placeholder="BANK-TXN-..." value={payRef} onChange={(e) => setPayRef(e.target.value)} />
          <Input label="Notes (optional)" placeholder="Partial tranche / GIRO batch…" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          <Button type="submit" fullWidth loading={savingPay}>Record Payment</Button>
        </form>
      </Modal>

      {/* Override Modal */}
      <Modal open={Boolean(overrideModal)} onClose={() => setOverrideModal(null)} title="Audited Payroll Override" subtitle={`Original calculated net: SGD ${Number(overrideModal?.calculated_net || 0).toFixed(2)}`}>
        <form onSubmit={saveOverride} className="xp-stack">
          <Input type="number" step="0.01" min="0" label="Revised Net Payable (SGD)" value={overrideAmount} onChange={(e) => setOverrideAmount(e.target.value)} required />
          <Input label="Reason (mandatory for audit)" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} required />
          <Button type="submit" fullWidth loading={savingOverride}>Save Override</Button>
        </form>
      </Modal>

      {/* Reopen Locked Run Modal */}
      <Modal open={reopenOpen} onClose={() => setReopenOpen(false)} title={`Reopen Payroll Run (${period})`} subtitle="A reason is mandatory and will be recorded in the Audit Trail.">
        <form onSubmit={(e) => { e.preventDefault(); transitionRun('reopen', reopenReason); }} className="xp-stack">
          <div className="xp-field">
            <label className="xp-label">Reason <span className="xp-req">*</span></label>
            <textarea className="xp-textarea" placeholder="Why is this locked run being reopened?" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} required />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setReopenOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Reopen Run</Button>
          </div>
        </form>
      </Modal>

      {/* Full Breakdown & Payment History Drawer */}
      <Drawer
        open={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.item ? `${detailData.item.employee_name || detailData.item.employee_id}` : ''}
        subtitle={detailData?.item ? `${detailData.item.period_month} · ${detailData.item.payment_status}` : ''}
        width={540}
      >
        {detailData && (
          <div className="xp-stack">
            {Array.isArray(detailData.item.statutory_flags) && detailData.item.statutory_flags.length > 0 && (
              <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12.5, color: '#92400e' }}>
                <strong>Statutory Flags:</strong>
                <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                  {detailData.item.statutory_flags.map((f, i) => (
                    <li key={i}>{typeof f === 'string' ? f : f.message || f.code || JSON.stringify(f)}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="xp-card xp-stack" style={{ gap: 6, fontSize: 13 }}>
              <strong style={{ marginBottom: 4 }}>Earnings</strong>
              <div className="xp-row-between"><span className="xp-muted">Basic Salary</span><span>SGD {Number(detailData.item.basic_salary || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Normal / OT Hours</span><span>{detailData.item.normal_hours}h / {detailData.item.ot_hours}h</span></div>
              <div className="xp-row-between"><span className="xp-muted">OT Pay (1.5×)</span><span>SGD {Number(detailData.item.ot_pay || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Allowances</span><span>SGD {Number(detailData.item.allowances || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Reimbursements (Claims)</span><span>SGD {Number(detailData.item.reimbursements || 0).toFixed(2)}</span></div>
              <div className="xp-row-between" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 6 }}><strong>Gross Earnings</strong><strong>SGD {Number(detailData.item.gross_earnings || 0).toFixed(2)}</strong></div>
            </div>

            <div className="xp-card xp-stack" style={{ gap: 6, fontSize: 13 }}>
              <strong style={{ marginBottom: 4 }}>Deductions &amp; Net</strong>
              <div className="xp-row-between"><span className="xp-muted">Unpaid Leave ({detailData.item.unpaid_leave_days || 0}d)</span><span>− SGD {Number(detailData.item.unpaid_leave_deduction || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Other Deductions</span><span>− SGD {Number(detailData.item.employee_deductions || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Employee CPF</span><span>− SGD {Number(detailData.item.employee_cpf || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">SHG Deduction</span><span>− SGD {Number(detailData.item.shg_deduction || 0).toFixed(2)}</span></div>
              <div className="xp-row-between" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 6 }}><strong>Calculated Net</strong><strong>SGD {Number(detailData.item.calculated_net || 0).toFixed(2)}</strong></div>
              {detailData.item.override_amount != null && (
                <div style={{ padding: '6px 10px', borderRadius: 8, background: '#eff6ff', fontSize: 12 }}>
                  <strong>Override:</strong> SGD {Number(detailData.item.override_amount).toFixed(2)} — {detailData.item.override_reason}
                </div>
              )}
              <div className="xp-row-between"><strong>Final Net Payable</strong><strong>SGD {Number(detailData.item.net_payable || 0).toFixed(2)}</strong></div>
            </div>

            <div className="xp-card xp-stack" style={{ gap: 6, fontSize: 13 }}>
              <strong style={{ marginBottom: 4 }}>Employer Contributions</strong>
              <div className="xp-row-between"><span className="xp-muted">Employer CPF</span><span>SGD {Number(detailData.item.employer_cpf || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Foreign Worker Levy (FWL)</span><span>SGD {Number(detailData.item.foreign_worker_levy || 0).toFixed(2)}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Employer SDL</span><span>SGD {Number(detailData.item.employer_sdl || 0).toFixed(2)}</span></div>
              <div className="xp-row-between" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 6 }}><strong>Total Employer Cost</strong><strong>SGD {Number(detailData.item.employer_payroll_cost || 0).toFixed(2)}</strong></div>
            </div>

            <div className="xp-card xp-stack" style={{ gap: 8 }}>
              <div className="xp-row-between">
                <strong style={{ fontSize: 13 }}>Payment History ({detailData.payments.length})</strong>
                {isAdmin && (
                  <Button size="sm" variant={detailData.item.payslip_released ? 'secondary' : 'primary'} onClick={() => toggleRelease(detailData.item)}>
                    {detailData.item.payslip_released ? 'Hide Payslip' : 'Release Payslip'}
                  </Button>
                )}
              </div>
              {loadingDetail ? (
                <span className="xp-muted">Loading payments…</span>
              ) : detailData.payments.length > 0 ? (
                detailData.payments.map((pay) => (
                  <div key={pay.id} className="xp-row-between" style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 8, fontSize: 12.5 }}>
                    <div>
                      <strong>SGD {Number(pay.amount).toFixed(2)}</strong>
                      <div className="xp-muted">{String(pay.payment_date).slice(0, 10)} {pay.payment_reference ? `· ${pay.payment_reference}` : ''}</div>
                      {pay.notes && <div className="xp-muted">{pay.notes}</div>}
                    </div>
                  </div>
                ))
              ) : (
                <span className="xp-muted">No payments recorded yet.</span>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
