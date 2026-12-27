import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  Lock,
  CheckCircle2,
  Send,
  ClipboardCheck,
  RotateCcw,
  FilePenLine,
  Download,
  ArrowRight,
  AlertTriangle,
  Eye,
  Clock,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input, Modal, Drawer } from '../../components/ui/UIKit.jsx';
import { exportToExcel } from '../../utils/exportExcel.js';

const TONES = {
  draft: 'neutral',
  submitted: 'primary',
  supervisor_certified: 'primary',
  hr_approved: 'success',
  payroll_locked: 'success',
  returned: 'danger',
};

const FLOW_STEPS = [
  { icon: RefreshCw, title: '1. Generate', desc: 'Aggregate web + mobile hours & leave' },
  { icon: Send, title: '2. Submit', desc: 'Send draft timesheet for review' },
  { icon: ClipboardCheck, title: '3. Certify', desc: 'Supervisor verifies hours' },
  { icon: CheckCircle2, title: '4. HR Approve', desc: 'Approve or return with reason' },
  { icon: Lock, title: '5. Lock', desc: 'Freeze & queue for Payroll/Paynote' },
];

export default function TimesheetsPage() {
  const { showToast, user } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(false);

  // Return modal
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Post-lock Amendment modal
  const [amendTarget, setAmendTarget] = useState(null);
  const [amendForm, setAmendForm] = useState({ totalNormalHours: '', totalOtHours: '', reason: '' });
  const [savingAmend, setSavingAmend] = useState(false);

  // Detail Drawer
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = async () => {
    try {
      const res = await api.get(`/api/v1/hrms/timesheets?period=${period}`);
      setSheets(res.data?.timesheets || []);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load timesheets.', 'error');
    }
  };
  useEffect(() => { load(); }, [period]);

  const totals = useMemo(() => {
    return sheets.reduce(
      (acc, t) => ({
        normal: acc.normal + Number(t.total_normal_hours || 0),
        ot: acc.ot + Number(t.total_ot_hours || 0),
        exceptions: acc.exceptions + Number(t.exceptions_count || 0),
        locked: acc.locked + (t.status === 'payroll_locked' ? 1 : 0),
        pending: acc.pending + (['submitted', 'supervisor_certified'].includes(t.status) ? 1 : 0),
      }),
      { normal: 0, ot: 0, exceptions: 0, locked: 0, pending: 0 }
    );
  }, [sheets]);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/api/v1/hrms/timesheets/generate', { periodMonth: period });
      if (res.data?.success) {
        showToast(`Generated ${res.data.timesheets.length} monthly timesheet(s) for ${period}.`, 'success');
        load();
      } else {
        showToast(res.data?.message || 'Failed to generate timesheets.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to generate timesheets.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const transition = async (id, action, reason) => {
    try {
      const res = await api.post(`/api/v1/hrms/timesheets/${id}/transition`, {
        action,
        ...(reason ? { reason } : {}),
      });
      if (res.data?.success) {
        showToast(`Timesheet updated to "${res.data.timesheet.status}".`, 'success');
        load();
      } else {
        showToast(res.data?.message || 'Transition failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Transition failed.', 'error');
    }
  };

  const confirmReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget) return;
    if (!returnReason.trim()) return showToast('Please enter a return reason.', 'error');
    setSubmittingReturn(true);
    try {
      await transition(returnTarget.id, 'return', returnReason.trim());
      setReturnTarget(null);
      setReturnReason('');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const openAmend = (t) => {
    setAmendTarget(t);
    setAmendForm({
      totalNormalHours: String(t.total_normal_hours ?? 0),
      totalOtHours: String(t.total_ot_hours ?? 0),
      reason: '',
    });
  };

  const submitAmend = async (e) => {
    e.preventDefault();
    if (!amendTarget) return;
    if (!amendForm.reason.trim()) return showToast('A reason is mandatory for amendments.', 'error');
    setSavingAmend(true);
    try {
      const res = await api.post(`/api/v1/hrms/timesheets/${amendTarget.id}/amend`, {
        totalNormalHours: Number(amendForm.totalNormalHours),
        totalOtHours: Number(amendForm.totalOtHours),
        reason: amendForm.reason.trim(),
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Amendment failed.', 'error');
      showToast(`Amendment saved as v${res.data.timesheet.version} & queued for Paynote.`, 'success');
      setAmendTarget(null);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Amendment failed.', 'error');
    } finally {
      setSavingAmend(false);
    }
  };

  const openDetails = async (t) => {
    setDetailData({ timesheet: t, amendments: [], syncLogs: [] });
    setLoadingDetail(true);
    try {
      const res = await api.get(`/api/v1/hrms/timesheets/${t.id}/details`);
      if (res.data?.success) {
        setDetailData({
          timesheet: { ...t, ...res.data.timesheet },
          amendments: res.data.amendments || [],
          syncLogs: res.data.syncLogs || [],
        });
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleExport = () => {
    exportToExcel({
      sheetName: `Timesheets_${period}`,
      fileName: `timesheets_${period}.xlsx`,
      columns: [
        { header: 'Employee ID', key: 'employee_id', width: 14 },
        { header: 'Name', key: 'employee_name', width: 22 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Period', key: 'period_month', width: 12 },
        { header: 'Normal Hrs', key: 'total_normal_hours', width: 14 },
        { header: 'OT Hrs', key: 'total_ot_hours', width: 12 },
        { header: 'Leave Days', key: 'total_leave_days', width: 12 },
        { header: 'Declared Hrs', key: 'total_declared_hours', width: 14 },
        { header: 'Certified Hrs', key: 'total_certified_hours', width: 14 },
        { header: 'Approved Hrs', key: 'total_approved_hours', width: 14 },
        { header: 'Exceptions', key: 'exceptions_count', width: 12 },
        { header: 'Status', key: 'status', width: 18 },
        { header: 'Version', key: 'version', width: 10 },
      ],
      rows: sheets,
    });
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Monthly Timesheets &amp; Locking</h1>
          <p>Aggregates web &amp; mobile attendance plus approved leave — actual OT preserved with no truncation.</p>
        </div>
        <div className="xp-row" style={{ flexWrap: 'wrap' }}>
          <div style={{ width: 168 }}>
            <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
          </div>
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={sheets.length === 0}>
            <Download size={15} /> Export
          </Button>
          {isAdmin && (
            <Button size="sm" onClick={generate} loading={loading}>
              <RefreshCw size={15} /> Generate
            </Button>
          )}
        </div>
      </div>

      {/* Visual Flow Banner */}
      <Card title="Timesheet Approval & Locking Flow" subtitle="Strict server-enforced state transitions with Paynote sync on lock">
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
          <div><div className="xp-kpi-label">Normal Hours</div><div className="xp-kpi-val">{totals.normal.toFixed(1)}h</div></div>
          <div className="xp-kpi-icon"><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Actual OT Hours</div><div className="xp-kpi-val">{totals.ot.toFixed(1)}h</div></div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><RefreshCw size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Pending Review</div><div className="xp-kpi-val">{totals.pending}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#fffbeb', color: '#b45309' }}><AlertTriangle size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Locked for Payroll</div><div className="xp-kpi-val">{totals.locked} / {sheets.length}</div></div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><Lock size={20} /></div>
        </div>
      </div>

      <Card title={`Timesheets — ${period}`}>
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Normal Hrs</th>
                <th>Actual OT</th>
                <th>Leave Days</th>
                <th>Decl / Cert / Appr</th>
                <th>Exceptions</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sheets.map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong>{t.employee_name || t.employee_id}</strong>
                    <div className="xp-muted" style={{ fontSize: 11.5 }}>
                      {t.employee_id} · {t.department || 'Unassigned'} · v{t.version}
                    </div>
                  </td>
                  <td>{Number(t.total_normal_hours || 0).toFixed(2)}h</td>
                  <td><strong>{Number(t.total_ot_hours || 0).toFixed(2)}h</strong></td>
                  <td>{t.total_leave_days ?? 0}</td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                    {Number(t.total_declared_hours || 0).toFixed(1)} / {Number(t.total_certified_hours || 0).toFixed(1)} / <strong>{Number(t.total_approved_hours || 0).toFixed(1)}h</strong>
                  </td>
                  <td>
                    {Number(t.exceptions_count || 0) > 0 ? (
                      <Badge tone="danger">{t.exceptions_count} flagged</Badge>
                    ) : (
                      <Badge tone="neutral">0</Badge>
                    )}
                  </td>
                  <td>
                    <Badge tone={TONES[t.status] || 'neutral'}>{t.status}</Badge>
                    {t.status === 'returned' && t.return_reason && (
                      <div className="xp-muted" style={{ fontSize: 11, color: '#be123c', maxWidth: 160, marginTop: 2 }}>
                        {t.return_reason}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="xp-icon-btn" title="View details & history" onClick={() => openDetails(t)}>
                        <Eye size={15} />
                      </button>
                      {['draft', 'returned'].includes(t.status) && (
                        <Button size="sm" variant="secondary" onClick={() => transition(t.id, 'submit')}>
                          {t.status === 'returned' ? 'Resubmit' : 'Submit'}
                        </Button>
                      )}
                      {t.status === 'submitted' && (
                        <Button size="sm" variant="secondary" onClick={() => transition(t.id, 'certify')}>Certify</Button>
                      )}
                      {isAdmin && ['submitted', 'supervisor_certified'].includes(t.status) && (
                        <Button size="sm" onClick={() => transition(t.id, 'approve')}>
                          <CheckCircle2 size={14} /> Approve
                        </Button>
                      )}
                      {isAdmin && ['submitted', 'supervisor_certified', 'hr_approved'].includes(t.status) && (
                        <Button size="sm" variant="danger" onClick={() => { setReturnTarget(t); setReturnReason(''); }}>
                          <RotateCcw size={13} /> Return
                        </Button>
                      )}
                      {isAdmin && t.status === 'hr_approved' && (
                        <Button size="sm" onClick={() => transition(t.id, 'lock')}>
                          <Lock size={14} /> Lock
                        </Button>
                      )}
                      {isAdmin && t.status === 'payroll_locked' && (
                        <Button size="sm" variant="secondary" onClick={() => openAmend(t)}>
                          <FilePenLine size={13} /> Amend
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {sheets.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>
                    Click <strong>Generate</strong> to aggregate monthly attendance (web + mobile) and approved leave into timesheets.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Return Reason Modal */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title="Return Timesheet"
        subtitle={returnTarget ? `${returnTarget.employee_name || returnTarget.employee_id} · ${returnTarget.period_month}` : ''}
      >
        <form onSubmit={confirmReturn} className="xp-stack">
          <div className="xp-field">
            <label className="xp-label">Reason for returning <span className="xp-req">*</span></label>
            <textarea
              className="xp-textarea"
              placeholder="Explain what needs correction before resubmission…"
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              required
            />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setReturnTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={submittingReturn}>Return Timesheet</Button>
          </div>
        </form>
      </Modal>

      {/* Post-lock Amendment Modal */}
      <Modal
        open={Boolean(amendTarget)}
        onClose={() => setAmendTarget(null)}
        title="Post-Lock Timesheet Amendment"
        subtitle={amendTarget ? `${amendTarget.employee_name || amendTarget.employee_id} · v${amendTarget.version} → v${Number(amendTarget.version || 1) + 1}` : ''}
      >
        <form onSubmit={submitAmend} className="xp-stack">
          <p className="xp-muted" style={{ margin: 0, fontSize: 12.5 }}>
            Prior totals are preserved in version history. A new correction payload will be queued in Paynote Sync Log.
          </p>
          <div className="xp-grid-2">
            <Input
              type="number"
              step="0.25"
              min="0"
              label="New Normal Hours"
              value={amendForm.totalNormalHours}
              onChange={(e) => setAmendForm({ ...amendForm, totalNormalHours: e.target.value })}
              required
            />
            <Input
              type="number"
              step="0.25"
              min="0"
              label="New OT Hours"
              value={amendForm.totalOtHours}
              onChange={(e) => setAmendForm({ ...amendForm, totalOtHours: e.target.value })}
              required
            />
          </div>
          <div className="xp-field">
            <label className="xp-label">Mandatory Reason <span className="xp-req">*</span></label>
            <textarea
              className="xp-textarea"
              placeholder="Reason for amending locked payroll hours…"
              value={amendForm.reason}
              onChange={(e) => setAmendForm({ ...amendForm, reason: e.target.value })}
              required
            />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setAmendTarget(null)}>Cancel</Button>
            <Button type="submit" loading={savingAmend}>Save Amendment</Button>
          </div>
        </form>
      </Modal>

      {/* Detail & History Drawer */}
      <Drawer
        open={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.timesheet ? `${detailData.timesheet.employee_name || detailData.timesheet.employee_id}` : ''}
        subtitle={detailData?.timesheet ? `${detailData.timesheet.period_month} · v${detailData.timesheet.version} · ${detailData.timesheet.status}` : ''}
        width={540}
      >
        {detailData && (
          <div className="xp-stack">
            <div className="xp-card xp-stack" style={{ gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Site Breakdown</strong>
              {Array.isArray(detailData.timesheet.site_breakdown) && detailData.timesheet.site_breakdown.length > 0 ? (
                detailData.timesheet.site_breakdown.map((sb, i) => (
                  <div key={i} className="xp-row-between" style={{ fontSize: 13 }}>
                    <span>{sb.site}</span>
                    <strong>{Number(sb.hours || 0).toFixed(2)}h</strong>
                  </div>
                ))
              ) : (
                <span className="xp-muted">No hours recorded by site this month.</span>
              )}
            </div>

            <div className="xp-card xp-stack" style={{ gap: 8, fontSize: 13 }}>
              <strong style={{ fontSize: 13 }}>Workflow Timestamps</strong>
              <div className="xp-row-between"><span className="xp-muted">Submitted</span><span>{detailData.timesheet.submitted_at ? new Date(detailData.timesheet.submitted_at).toLocaleString() : '—'}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Certified</span><span>{detailData.timesheet.certified_at ? new Date(detailData.timesheet.certified_at).toLocaleString() : '—'}</span></div>
              <div className="xp-row-between"><span className="xp-muted">HR Approved</span><span>{detailData.timesheet.approved_at ? new Date(detailData.timesheet.approved_at).toLocaleString() : '—'}</span></div>
              <div className="xp-row-between"><span className="xp-muted">Payroll Locked</span><span>{detailData.timesheet.locked_at ? new Date(detailData.timesheet.locked_at).toLocaleString() : '—'}</span></div>
              {detailData.timesheet.return_reason && (
                <div style={{ marginTop: 4, padding: '8px 10px', borderRadius: 8, background: '#fff1f2', color: '#be123c', fontSize: 12.5 }}>
                  <strong>Return Reason:</strong> {detailData.timesheet.return_reason}
                </div>
              )}
            </div>

            <div className="xp-card xp-stack" style={{ gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Post-Lock Amendments ({detailData.amendments.length})</strong>
              {loadingDetail ? (
                <span className="xp-muted">Loading history…</span>
              ) : detailData.amendments.length > 0 ? (
                detailData.amendments.map((a) => (
                  <div key={a.id} style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 8, fontSize: 12.5 }}>
                    <div className="xp-row-between">
                      <strong>v{a.version}</strong>
                      <span className="xp-muted">{new Date(a.created_at).toLocaleString()}</span>
                    </div>
                    <div>
                      Normal: {a.old_totals?.normalHours}h → <strong>{a.new_totals?.normalHours}h</strong> ·
                      OT: {a.old_totals?.otHours}h → <strong>{a.new_totals?.otHours}h</strong>
                    </div>
                    <div className="xp-muted">Reason: {a.reason}</div>
                  </div>
                ))
              ) : (
                <span className="xp-muted">No amendments recorded.</span>
              )}
            </div>

            <div className="xp-card xp-stack" style={{ gap: 8 }}>
              <strong style={{ fontSize: 13 }}>Paynote Sync Queue ({detailData.syncLogs.length})</strong>
              {detailData.syncLogs.length > 0 ? (
                detailData.syncLogs.map((s) => (
                  <div key={s.id} className="xp-row-between" style={{ fontSize: 12.5 }}>
                    <span>{s.source_type} (v{s.revision})</span>
                    <Badge tone={s.status === 'synced' ? 'success' : s.status === 'failed' ? 'danger' : 'warning'}>{s.status}</Badge>
                  </div>
                ))
              ) : (
                <span className="xp-muted">Queued automatically once timesheet is locked.</span>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
