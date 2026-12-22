import React, { useEffect, useState } from 'react';
import { RefreshCw, Lock, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input } from '../../components/ui/UIKit.jsx';

const TONES = {
  draft: 'neutral',
  submitted: 'primary',
  supervisor_certified: 'primary',
  hr_approved: 'success',
  payroll_locked: 'success',
  returned: 'danger',
};

export default function TimesheetsPage() {
  const { showToast } = useAuth();
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const res = await api.get(`/api/v1/hrms/timesheets?period=${period}`);
    setSheets(res.data?.timesheets || []);
  };
  useEffect(() => { load(); }, [period]);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/api/v1/hrms/timesheets/generate', { periodMonth: period });
      if (res.data?.success) {
        showToast(`Generated ${res.data.timesheets.length} monthly timesheet(s).`, 'success');
        load();
      }
    } finally {
      setLoading(false);
    }
  };

  const transition = async (id, action) => {
    const res = await api.post(`/api/v1/hrms/timesheets/${id}/transition`, { action });
    if (res.data?.success) {
      showToast(`Timesheet updated to ${res.data.timesheet.status}.`, 'success');
      load();
    } else showToast(res.data?.message || 'Transition failed.', 'error');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Monthly Timesheets & Locking</h1>
          <p>Draft → Submitted → Supervisor Certified → HR Approved → Payroll Locked (actual OT preserved with no truncation).</p>
        </div>
        <div className="xp-row">
          <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ width: 170 }} />
          <Button onClick={generate} loading={loading}><RefreshCw size={15} /> Generate</Button>
        </div>
      </div>

      <Card>
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Normal Hrs</th>
                <th>Actual OT Hrs</th>
                <th>Leave Days</th>
                <th>Declared / Certified</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sheets.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.employee_name || t.employee_id}</strong><div className="xp-muted" style={{ fontSize: 12 }}>{t.employee_id} · v{t.version}</div></td>
                  <td>{t.total_normal_hours}</td>
                  <td><strong>{t.total_ot_hours}</strong></td>
                  <td>{t.total_leave_days}</td>
                  <td>{t.total_declared_hours}h / {t.total_certified_hours}h</td>
                  <td><Badge tone={TONES[t.status] || 'neutral'}>{t.status}</Badge></td>
                  <td>
                    <div className="xp-row" style={{ gap: 6 }}>
                      {t.status === 'draft' && <Button size="sm" variant="secondary" onClick={() => transition(t.id, 'submit')}>Submit</Button>}
                      {t.status === 'submitted' && <Button size="sm" variant="secondary" onClick={() => transition(t.id, 'certify')}>Certify</Button>}
                      {['submitted', 'supervisor_certified'].includes(t.status) && (
                        <Button size="sm" onClick={() => transition(t.id, 'approve')}><CheckCircle2 size={14} /> Approve</Button>
                      )}
                      {t.status === 'hr_approved' && (
                        <Button size="sm" onClick={() => transition(t.id, 'lock')}><Lock size={14} /> Lock</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {sheets.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>Click &ldquo;Generate&rdquo; to aggregate monthly attendance and leave into timesheets.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
