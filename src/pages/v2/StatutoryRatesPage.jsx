import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Scale, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Select } from '../../components/ui/UIKit.jsx';

export default function StatutoryRatesPage() {
  const { showToast } = useAuth();
  const [rates, setRates] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [form, setForm] = useState({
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
    sourceNote: '',
  });

  const load = async () => {
    const [rRes, aRes] = await Promise.all([
      api.get('/api/v1/hrms/frs/statutory-rates').catch(() => ({ data: { rates: [] } })),
      api.get('/api/v1/hrms/frs/compliance/alerts?days=90').catch(() => ({ data: { alerts: [] } })),
    ]);
    setRates(rRes.data?.rates || []);
    setAlerts(aRes.data?.alerts || []);
  };
  useEffect(() => { load(); }, []);

  const addRate = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/hrms/frs/statutory-rates', form);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to save rate.', 'error');
    showToast('Statutory rate added.', 'success');
    load();
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Statutory Rates & Compliance (SG)</h1>
          <p>No rates are hardcoded in source code. Configure effective-dated CPF, SDL, and SHG tables verified against cpf.gov.sg / skillsfuture.gov.sg / mom.gov.sg.</p>
        </div>
      </div>

      <Card title="Add Effective-Dated Rate Rule" action={<Scale size={18} color="#007aff" />}>
        <form onSubmit={addRate} className="xp-grid-3">
          <Select label="Rule Type" value={form.ruleType} onChange={(e) => setForm({ ...form, ruleType: e.target.value })} options={['CPF', 'SDL', 'SHG']} />
          <Select label="Residency Class" value={form.residencyClass} onChange={(e) => setForm({ ...form, residencyClass: e.target.value })} options={['ALL', 'Citizen', 'PR_Y1', 'PR_Y2', 'PR_Y3_PLUS']} />
          <Select label="PR Arrangement" value={form.prArrangement} onChange={(e) => setForm({ ...form, prArrangement: e.target.value })} options={['FULL', 'GRADUATED', 'ALL']} />
          <Input type="number" label="Min Age" value={form.minAge} onChange={(e) => setForm({ ...form, minAge: e.target.value })} />
          <Input type="number" label="Max Age" value={form.maxAge} onChange={(e) => setForm({ ...form, maxAge: e.target.value })} />
          <Input type="number" step="0.01" label="Wage Ceiling (SGD)" value={form.wageCeiling} onChange={(e) => setForm({ ...form, wageCeiling: e.target.value })} />
          <Input type="number" step="0.0001" label="Employee Rate (decimal)" value={form.employeeRate} onChange={(e) => setForm({ ...form, employeeRate: e.target.value })} />
          <Input type="number" step="0.0001" label="Employer Rate (decimal)" value={form.employerRate} onChange={(e) => setForm({ ...form, employerRate: e.target.value })} />
          <Input type="number" step="0.01" label="Flat Amount (optional)" value={form.flatAmount} onChange={(e) => setForm({ ...form, flatAmount: e.target.value })} />
          <Input type="date" label="Effective From" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
          <Input label="Source Note" placeholder="e.g. CPF Board 2026 schedule" value={form.sourceNote} onChange={(e) => setForm({ ...form, sourceNote: e.target.value })} />
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button type="submit" fullWidth><Plus size={15} /> Add Rule</Button>
          </div>
        </form>
      </Card>

      <Card title="Configured Statutory Rules">
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead><tr><th>Type</th><th>Class</th><th>Ages</th><th>Ceiling</th><th>Emp %</th><th>Er %</th><th>Effective</th><th>Action</th></tr></thead>
            <tbody>
              {rates.map((r) => (
                <tr key={r.id}>
                  <td><Badge tone="primary">{r.rule_type}</Badge></td>
                  <td>{r.residency_class} ({r.pr_arrangement})</td>
                  <td>{r.min_age}–{r.max_age}</td>
                  <td>{r.wage_ceiling != null ? `SGD ${r.wage_ceiling}` : '—'}</td>
                  <td>{(Number(r.employee_rate) * 100).toFixed(2)}%</td>
                  <td>{(Number(r.employer_rate) * 100).toFixed(2)}%</td>
                  <td>{String(r.effective_from).slice(0, 10)}</td>
                  <td>
                    <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/hrms/frs/statutory-rates/${r.id}`); load(); }}>
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
              {rates.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>No statutory rate rules configured yet. Payroll will flag missing CPF/SDL config until rules are added.</td></tr>}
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
    </div>
  );
}
