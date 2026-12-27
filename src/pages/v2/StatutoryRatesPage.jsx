import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Scale,
  AlertTriangle,
  Edit3,
  Calculator,
  ArrowRight,
  CheckCircle2,
  Power,
  Wallet,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Select, Modal } from '../../components/ui/UIKit.jsx';

const FLOW_STEPS = [
  { icon: Scale, title: '1. Configure Rules', desc: 'Add CPF, SDL & SHG tables' },
  { icon: Calculator, title: '2. Simulate Rate', desc: 'Verify match before payroll' },
  { icon: Wallet, title: '3. Run Payroll', desc: 'Auto-applied by effective date' },
  { icon: AlertTriangle, title: '4. Track Expiry', desc: 'Monitor 90d compliance alerts' },
];

const emptyForm = () => ({
  id: null,
  ruleType: 'CPF',
  residencyClass: 'Citizen',
  prArrangement: 'FULL',
  minAge: '0',
  maxAge: '55',
  wageCeiling: '7400',
  employeeRate: '0.20',
  employerRate: '0.17',
  flatAmount: '',
  effectiveFrom: new Date().toISOString().slice(0, 10),
  effectiveTo: '',
  sourceNote: '',
});

export default function StatutoryRatesPage() {
  const { showToast } = useAuth();
  const [rates, setRates] = useState([]);
  const [coverage, setCoverage] = useState({ CPF: 0, SDL: 0, SHG: 0 });
  const [alerts, setAlerts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Simulator
  const [simOpen, setSimOpen] = useState(false);
  const [simInput, setSimInput] = useState({
    residencyStatus: 'Citizen',
    prArrangement: 'FULL',
    age: '35',
    grossSalary: '4500',
    periodDate: new Date().toISOString().slice(0, 10),
  });
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const load = async () => {
    try {
      const [rRes, aRes] = await Promise.all([
        api.get('/api/v1/hrms/frs/statutory-rates').catch(() => ({ data: { rates: [], coverage: { CPF: 0, SDL: 0, SHG: 0 } } })),
        api.get('/api/v1/hrms/frs/compliance/alerts?days=90').catch(() => ({ data: { alerts: [] } })),
      ]);
      setRates(rRes.data?.rates || []);
      setCoverage(rRes.data?.coverage || { CPF: 0, SDL: 0, SHG: 0 });
      setAlerts(aRes.data?.alerts || []);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load statutory rates.', 'error');
    }
  };
  useEffect(() => { load(); }, []);

  const saveRate = async (e) => {
    e.preventDefault();
    const empR = Number(form.employeeRate);
    const erR = Number(form.employerRate);
    if (empR < 0 || empR > 1 || erR < 0 || erR > 1) {
      return showToast('Rates must be decimals between 0 and 1 (e.g. 0.20 for 20%).', 'error');
    }
    if (Number(form.maxAge) < Number(form.minAge)) {
      return showToast('Max age must be greater than or equal to Min age.', 'error');
    }
    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      return showToast('Effective To cannot be before Effective From.', 'error');
    }
    setSaving(true);
    try {
      const res = form.id
        ? await api.put(`/api/v1/hrms/frs/statutory-rates/${form.id}`, form)
        : await api.post('/api/v1/hrms/frs/statutory-rates', form);
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to save rate.', 'error');
      showToast(form.id ? 'Statutory rate updated.' : 'Statutory rate added.', 'success');
      setForm(emptyForm());
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save rate.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const editRate = (r) => {
    setForm({
      id: r.id,
      ruleType: r.rule_type,
      residencyClass: r.residency_class,
      prArrangement: r.pr_arrangement,
      minAge: String(r.min_age ?? 0),
      maxAge: String(r.max_age ?? 150),
      wageCeiling: r.wage_ceiling != null ? String(r.wage_ceiling) : '',
      employeeRate: String(r.employee_rate ?? 0),
      employerRate: String(r.employer_rate ?? 0),
      flatAmount: r.flat_amount != null ? String(r.flat_amount) : '',
      effectiveFrom: String(r.effective_from || '').slice(0, 10),
      effectiveTo: r.effective_to ? String(r.effective_to).slice(0, 10) : '',
      sourceNote: r.source_note || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (r) => {
    try {
      const res = await api.put(`/api/v1/hrms/frs/statutory-rates/${r.id}`, { isActive: !r.is_active });
      if (!res.data?.success) return showToast(res.data?.message || 'Toggle failed.', 'error');
      showToast(r.is_active ? 'Rule deactivated.' : 'Rule activated.', 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Toggle failed.', 'error');
    }
  };

  const deleteRate = async (r) => {
    if (!window.confirm(`Delete ${r.rule_type} rule (${r.residency_class}, ages ${r.min_age}–${r.max_age})?`)) return;
    try {
      const res = await api.delete(`/api/v1/hrms/frs/statutory-rates/${r.id}`);
      if (!res.data?.success) return showToast(res.data?.message || 'Delete failed.', 'error');
      showToast('Statutory rule deleted.', 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Delete failed.', 'error');
    }
  };

  const runSim = async (e) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await api.post('/api/v1/hrms/frs/statutory-rates/simulate', simInput);
      if (res.data?.success) setSimResult(res.data);
      else showToast(res.data?.message || 'Simulation failed.', 'error');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Simulation failed.', 'error');
    } finally {
      setSimLoading(false);
    }
  };

  const empPct = Number.isFinite(Number(form.employeeRate)) ? `${(Number(form.employeeRate) * 100).toFixed(2)}%` : '—';
  const erPct = Number.isFinite(Number(form.employerRate)) ? `${(Number(form.employerRate) * 100).toFixed(2)}%` : '—';

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Statutory Rates &amp; Compliance (SG)</h1>
          <p>Zero hardcoded rates — configure effective-dated CPF, SDL, and SHG tables verified against cpf.gov.sg / skillsfuture.gov.sg / mom.gov.sg.</p>
        </div>
        <div className="xp-row">
          <Button variant="secondary" size="sm" onClick={() => { setSimResult(null); setSimOpen(true); }}>
            <Calculator size={14} /> Test Simulator
          </Button>
          <Link to="/dashboard/payroll" className="xp-btn xp-btn--primary xp-btn--sm">
            <Wallet size={14} /> Go to Payroll
          </Link>
        </div>
      </div>

      {/* Visual Flow Banner */}
      <Card title="Statutory Rate & Compliance Flow" subtitle="How configured rules flow directly into Payroll">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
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

      {/* Active Coverage Status */}
      <div className="xp-grid-3">
        {['CPF', 'SDL', 'SHG'].map((type) => {
          const count = coverage[type] || 0;
          return (
            <div key={type} className="xp-kpi">
              <div>
                <div className="xp-kpi-label">{type} Active Rules</div>
                <div className="xp-kpi-val">{count}</div>
                <div className="xp-kpi-sub">{count > 0 ? 'Configured for payroll' : 'Missing — payroll will flag'}</div>
              </div>
              <div
                className="xp-kpi-icon"
                style={{
                  background: count > 0 ? '#ecfdf5' : '#fffbeb',
                  color: count > 0 ? '#059669' : '#b45309',
                }}
              >
                {count > 0 ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
              </div>
            </div>
          );
        })}
      </div>

      <Card
        title={form.id ? 'Edit Statutory Rate Rule' : 'Add Effective-Dated Rate Rule'}
        subtitle="Enter rates as decimals (e.g. 0.20 = 20%, 0.0025 = 0.25%)."
        action={
          form.id ? (
            <Button variant="secondary" size="sm" onClick={() => setForm(emptyForm())}>Cancel Edit</Button>
          ) : (
            <Scale size={18} color="#026ce7" />
          )
        }
      >
        <form onSubmit={saveRate} className="xp-grid-3">
          <Select label="Rule Type" value={form.ruleType} onChange={(e) => setForm({ ...form, ruleType: e.target.value })} options={['CPF', 'SDL', 'SHG']} />
          <Select label="Residency Class" value={form.residencyClass} onChange={(e) => setForm({ ...form, residencyClass: e.target.value })} options={['ALL', 'Citizen', 'PR_Y1', 'PR_Y2', 'PR_Y3_PLUS']} />
          <Select label="PR Arrangement" value={form.prArrangement} onChange={(e) => setForm({ ...form, prArrangement: e.target.value })} options={['FULL', 'GRADUATED', 'ALL']} />
          <Input type="number" min="0" label="Min Age" value={form.minAge} onChange={(e) => setForm({ ...form, minAge: e.target.value })} required />
          <Input type="number" min="0" label="Max Age" value={form.maxAge} onChange={(e) => setForm({ ...form, maxAge: e.target.value })} required />
          <Input type="number" step="0.01" min="0" label="Wage Ceiling (SGD)" placeholder="e.g. 7400 or 4500" value={form.wageCeiling} onChange={(e) => setForm({ ...form, wageCeiling: e.target.value })} />
          <Input
            type="number"
            step="0.0001"
            min="0"
            max="1"
            label="Employee Rate (decimal)"
            hint={`Equals ${empPct}`}
            value={form.employeeRate}
            onChange={(e) => setForm({ ...form, employeeRate: e.target.value })}
          />
          <Input
            type="number"
            step="0.0001"
            min="0"
            max="1"
            label="Employer Rate (decimal)"
            hint={`Equals ${erPct}`}
            value={form.employerRate}
            onChange={(e) => setForm({ ...form, employerRate: e.target.value })}
          />
          <Input type="number" step="0.01" min="0" label="Flat Amount (optional)" placeholder="Used for SHG / fixed SDL" value={form.flatAmount} onChange={(e) => setForm({ ...form, flatAmount: e.target.value })} />
          <Input type="date" label="Effective From" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
          <Input type="date" label="Effective To (optional)" value={form.effectiveTo} onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })} />
          <Input label="Source Note" placeholder="e.g. CPF Board 2026 schedule" value={form.sourceNote} onChange={(e) => setForm({ ...form, sourceNote: e.target.value })} />
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button type="submit" fullWidth loading={saving}>
              <Plus size={15} /> {form.id ? 'Update Rule' : 'Add Rule'}
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Configured Statutory Rules">
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Class</th>
                <th>Ages</th>
                <th>Ceiling / Flat</th>
                <th>Emp %</th>
                <th>Er %</th>
                <th>Effective</th>
                <th>Source</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((r) => (
                <tr key={r.id}>
                  <td><Badge tone="primary">{r.rule_type}</Badge></td>
                  <td>{r.residency_class} ({r.pr_arrangement})</td>
                  <td>{r.min_age}–{r.max_age}</td>
                  <td>
                    {r.wage_ceiling != null ? `SGD ${Number(r.wage_ceiling).toFixed(0)}` : '—'}
                    {r.flat_amount != null && <div className="xp-muted" style={{ fontSize: 11 }}>Flat: SGD {Number(r.flat_amount).toFixed(2)}</div>}
                  </td>
                  <td>{(Number(r.employee_rate) * 100).toFixed(2)}%</td>
                  <td>{(Number(r.employer_rate) * 100).toFixed(2)}%</td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                    {String(r.effective_from || '').slice(0, 10)}
                    {r.effective_to ? ` → ${String(r.effective_to).slice(0, 10)}` : ''}
                  </td>
                  <td style={{ maxWidth: 160, fontSize: 12 }}>{r.source_note || '—'}</td>
                  <td><Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 4 }}>
                      <button type="button" className="xp-icon-btn" title="Edit rule" onClick={() => editRate(r)}>
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        className="xp-icon-btn"
                        style={{ color: r.is_active ? '#b45309' : '#059669' }}
                        title={r.is_active ? 'Deactivate rule' : 'Activate rule'}
                        onClick={() => toggleActive(r)}
                      >
                        <Power size={15} />
                      </button>
                      <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} title="Delete rule" onClick={() => deleteRate(r)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rates.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>
                    No statutory rate rules configured yet. Payroll will flag missing CPF/SDL config until rules are added.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Upcoming Compliance & Document Expiry Alerts" action={<AlertTriangle size={18} color="#b45309" />}>
        <div className="xp-stack" style={{ gap: 8 }}>
          {alerts.map((a) => (
            <div key={a.id} className="xp-row-between" style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
              <span><strong>{a.employee_name || a.employee_id}</strong> — {a.title} ({a.record_category})</span>
              <Badge tone={Number(a.days_remaining) <= 30 ? 'danger' : 'warning'}>{Number(a.days_remaining) < 0 ? 'Overdue' : `${a.days_remaining}d left`}</Badge>
            </div>
          ))}
          {alerts.length === 0 && <span className="xp-muted">No expiring compliance documents within 90 days.</span>}
        </div>
      </Card>

      {/* Rate Simulator Modal */}
      <Modal
        open={simOpen}
        onClose={() => setSimOpen(false)}
        title="Statutory Rate Simulator"
        subtitle="Test which configured CPF / SDL / SHG rules match a sample employee before running payroll."
      >
        <form onSubmit={runSim} className="xp-stack">
          <div className="xp-grid-2">
            <Select
              label="Residency Class"
              value={simInput.residencyStatus}
              onChange={(e) => setSimInput({ ...simInput, residencyStatus: e.target.value })}
              options={['Citizen', 'PR_Y1', 'PR_Y2', 'PR_Y3_PLUS', 'EP', 'S Pass', 'Work Permit']}
            />
            <Select
              label="PR Arrangement"
              value={simInput.prArrangement}
              onChange={(e) => setSimInput({ ...simInput, prArrangement: e.target.value })}
              options={['FULL', 'GRADUATED', 'ALL']}
            />
            <Input type="number" min="16" max="100" label="Age" value={simInput.age} onChange={(e) => setSimInput({ ...simInput, age: e.target.value })} />
            <Input type="number" step="0.01" min="0" label="Gross Salary (SGD)" value={simInput.grossSalary} onChange={(e) => setSimInput({ ...simInput, grossSalary: e.target.value })} />
          </div>
          <Input type="date" label="Payroll Period Date" value={simInput.periodDate} onChange={(e) => setSimInput({ ...simInput, periodDate: e.target.value })} />
          <Button type="submit" fullWidth loading={simLoading}>Run Simulation</Button>

          {simResult?.result && (
            <div className="xp-card xp-stack" style={{ gap: 6, background: '#f8fafc', fontSize: 13 }}>
              <div className="xp-row-between"><span>Gross Earnings</span><strong>SGD {Number(simResult.result.grossEarnings).toFixed(2)}</strong></div>
              <div className="xp-row-between"><span>Employee CPF</span><span>− SGD {Number(simResult.result.employeeCpf).toFixed(2)}</span></div>
              <div className="xp-row-between"><span>SHG Deduction</span><span>− SGD {Number(simResult.result.shg).toFixed(2)}</span></div>
              <div className="xp-row-between"><strong>Net Pay</strong><strong>SGD {Number(simResult.result.netPayable).toFixed(2)}</strong></div>
              <div className="xp-row-between" style={{ borderTop: '1px solid #e2e8f0', paddingTop: 6 }}><span>Employer CPF</span><span>SGD {Number(simResult.result.employerCpf).toFixed(2)}</span></div>
              <div className="xp-row-between"><span>Employer SDL</span><span>SGD {Number(simResult.result.sdl).toFixed(2)}</span></div>
              <div className="xp-row-between"><strong>Total Employer Cost</strong><strong>SGD {Number(simResult.result.employerPayrollCost).toFixed(2)}</strong></div>
              {Array.isArray(simResult.result.flags) && simResult.result.flags.length > 0 && (
                <div style={{ marginTop: 6, color: '#b45309', fontSize: 12 }}>
                  <strong>Flags:</strong> {simResult.result.flags.join(', ')}
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
