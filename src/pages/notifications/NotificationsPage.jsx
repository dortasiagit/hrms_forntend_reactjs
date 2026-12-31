import React, { useEffect, useState, useCallback } from 'react';
import { createPath, Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Check,
  Trash2,
  Send,
  RefreshCw,
  Search,
  Settings,
  Megaphone,
  FileWarning,
  CalendarDays,
  Receipt,
  Wallet,
  Clock,
  ShieldAlert,
  ExternalLink,
  ArrowRight,
  Users,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, EmptyState, Input, Select, Modal } from '../../components/ui/UIKit.jsx';

const TYPE_META = {
  leave: { label: 'Leave', tone: 'primary', icon: CalendarDays },
  claim: { label: 'Claim', tone: 'warning', icon: Receipt },
  payroll: { label: 'Payroll', tone: 'success', icon: Wallet },
  timesheet: { label: 'Timesheet', tone: 'primary', icon: Clock },
  document_expiry: { label: 'Document Expiry', tone: 'danger', icon: FileWarning },
  announcement: { label: 'Announcement', tone: 'primary', icon: Megaphone },
  security: { label: 'Security', tone: 'danger', icon: ShieldAlert },
  attendance: { label: 'Attendance', tone: 'warning', icon: Clock },
  system: { label: 'System', tone: 'neutral', icon: Bell },
};

const QUICK_LINKS = [
  { value: '/dashboard/notifications', label: 'Notifications Inbox' },
  { value: '/dashboard/approvals?tab=leave', label: 'Approvals — Leave Requests' },
  { value: '/dashboard/approvals?tab=claims', label: 'Approvals — Expense Claims' },
  { value: '/dashboard/approvals?tab=timesheets', label: 'Approvals — Timesheets' },
  { value: '/dashboard/leave', label: 'Leave Management' },
  { value: '/dashboard/claims', label: 'Expense Claims' },
  { value: '/dashboard/timesheet', label: 'Timesheets' },
  { value: '/dashboard/payroll', label: 'Payroll' },
  { value: '/dashboard/attendance', label: 'Attendance' },
  { value: '/dashboard/employees', label: 'Employees' },
  { value: '/dashboard/notifications?tab=alerts', label: 'Document Expiry Alerts' },
];

const VALID_TABS = ['inbox', 'alerts'];

function emitNotifChange() {
  window.dispatchEvent(new CustomEvent('xp:notifications-changed'));
}

function formatRelativeTime(iso) {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationsPage() {
  const { showToast } = useAuth();
  const navigate = useNavigate();
  const profileOrigin = createPath(useLocation());
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = VALID_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'inbox';

  const [tab, setTab] = useState(initialTab);
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ unreadCount: 0, readCount: 0, totalCount: 0, countsByType: {} });
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all'); // all | unread | read
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchText, setSearchText] = useState('');

  // Document Expiry Alerts
  const [expiryItems, setExpiryItems] = useState([]);
  const [expirySummary, setExpirySummary] = useState({ totalTracked: 0, expiringCount: 0, expiredCount: 0, windowDays: 90 });
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [notifyingExpiry, setNotifyingExpiry] = useState(false);

  // Send Alert Modal
  const [sendOpen, setSendOpen] = useState(false);
  const [recipients, setRecipients] = useState({ adminCount: 0, employees: [] });
  const [sendForm, setSendForm] = useState({
    target: 'all',
    employeeId: '',
    type: 'announcement',
    title: '',
    message: '',
    link: '/dashboard/notifications',
  });
  const [sending, setSending] = useState(false);

  // Clear Modal
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && VALID_TABS.includes(t)) setTab(t);
  }, [searchParams]);

  const switchTab = (next) => {
    setTab(next);
    setSearchParams(next === 'inbox' ? {} : { tab: next });
  };

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (searchText.trim()) params.set('q', searchText.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await api.get(`/api/v1/hrms/notifications${qs}`);
      if (res.data?.success) {
        setItems(res.data.notifications || []);
        setCounts({
          unreadCount: res.data.unreadCount ?? 0,
          readCount: res.data.readCount ?? 0,
          totalCount: res.data.totalCount ?? 0,
          countsByType: res.data.countsByType || {},
        });
        setIsAdmin(Boolean(res.data.isAdmin));
      } else {
        showToast(res.data?.message || 'Failed to load notifications.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, searchText, showToast]);

  const loadExpiryAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const res = await api.get('/api/v1/hrms/employee-alerts/documents?days=90');
      if (res.data?.success) {
        setExpiryItems(res.data.items || []);
        setExpirySummary(res.data.summary || { totalTracked: 0, expiringCount: 0, expiredCount: 0, windowDays: 90 });
      }
    } catch {
      // Non-admins or users without active company safely ignore
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => { loadInbox(); }, [loadInbox]);
  useEffect(() => { loadExpiryAlerts(); }, [loadExpiryAlerts]);

  const openSendModal = async () => {
    setSendOpen(true);
    try {
      const r = await api.get('/api/v1/hrms/notifications/recipients');
      if (r.data?.success) {
        setRecipients({ adminCount: r.data.adminCount || 0, employees: r.data.employees || [] });
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to load recipients.', 'error');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!sendForm.title.trim() || !sendForm.message.trim()) {
      showToast('Title and message are required.', 'error');
      return;
    }
    if (sendForm.target === 'employee' && !sendForm.employeeId) {
      showToast('Select an employee recipient.', 'error');
      return;
    }
    setSending(true);
    try {
      const r = await api.post('/api/v1/hrms/notifications/send', sendForm);
      if (r.data?.success) {
        showToast(r.data.message || 'Notification sent.', 'success');
        setSendOpen(false);
        setSendForm({
          target: 'all',
          employeeId: '',
          type: 'announcement',
          title: '',
          message: '',
          link: '/dashboard/notifications',
        });
        await loadInbox();
        emitNotifChange();
      } else {
        showToast(r.data?.message || 'Could not send notification.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not send notification.', 'error');
    } finally {
      setSending(false);
    }
  };

  const markOneRead = async (id, silent = false) => {
    try {
      await api.post(`/api/v1/hrms/notifications/${id}/read`);
      if (!silent) showToast('Marked as read.', 'success');
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      if (!silent) showToast(err?.response?.data?.message || 'Failed to mark as read.', 'error');
    }
  };

  const openNotification = async (n) => {
    if (!n.readAt) {
      await markOneRead(n.id, true);
    }
    if (n.link && n.link.startsWith('/') && n.link !== '/dashboard/notifications') {
      navigate(n.link);
    }
  };

  const deleteOne = async (id) => {
    try {
      await api.delete(`/api/v1/hrms/notifications/${id}`);
      showToast('Notification removed.', 'success');
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete notification.', 'error');
    }
  };

  const markAllRead = async () => {
    try {
      const r = await api.post('/api/v1/hrms/notifications/read-all');
      showToast(`Marked ${r.data?.updated ?? 0} notification(s) as read.`, 'success');
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to mark all as read.', 'error');
    }
  };

  const sendTest = async () => {
    try {
      await api.post('/api/v1/hrms/notifications/test');
      showToast('Test notification created.', 'success');
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to send test notification.', 'error');
    }
  };

  const handleClear = async (readOnly) => {
    setClearing(true);
    try {
      const qs = readOnly ? '?readOnly=true' : '';
      const r = await api.delete(`/api/v1/hrms/notifications${qs}`);
      showToast(`Cleared ${r.data?.deleted ?? 0} notification(s).`, 'success');
      setClearOpen(false);
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to clear notifications.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const triggerExpiryReminder = async () => {
    setNotifyingExpiry(true);
    try {
      const r = await api.post('/api/v1/hrms/employee-alerts/documents/notify', { days: 90 });
      showToast(r.data?.message || 'Expiry reminder dispatched to admins.', 'success');
      await loadInbox();
      emitNotifChange();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to dispatch expiry reminder.', 'error');
    } finally {
      setNotifyingExpiry(false);
    }
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Notifications</h1>
          <p>Actionable alerts across leave, claims, payroll, timesheets, compliance expiry, and announcements.</p>
        </div>
        <div className="xp-row" style={{ flexWrap: 'wrap' }}>
          {isAdmin && (
            <Button variant="primary" size="sm" onClick={openSendModal}>
              <Megaphone size={14} /> Send Alert
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={sendTest}>
            <Send size={14} /> Test
          </Button>
          <Button variant="secondary" size="sm" onClick={markAllRead} disabled={counts.unreadCount === 0}>
            <CheckCheck size={14} /> Mark all read
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setClearOpen(true)} disabled={counts.totalCount === 0}>
            <Trash2 size={14} /> Clear
          </Button>
          <Link to="/dashboard/settings/notifications/in-app">
            <Button variant="ghost" size="sm"><Settings size={14} /> Preferences</Button>
          </Link>
        </div>
      </div>

      {/* 4-Step Flow Banner */}
      <Card>
        <div className="xp-row" style={{ flexWrap: 'wrap', gap: 10, fontSize: 13 }}>
          {[
            ['1. Event Triggered', 'Leave, claim, payroll, expiry, or HR alert'],
            ['2. Routed to Inbox', 'Delivered to target admins/employees'],
            ['3. Review & Open', 'Click alert to jump straight to action page'],
            ['4. Mark Read / Archive', 'Live badge clears automatically'],
          ].map(([title, sub], idx) => (
            <React.Fragment key={title}>
              <div style={{ flex: '1 1 160px', padding: '8px 12px', borderRadius: 10, background: '#f8fafc' }}>
                <strong style={{ color: '#026ce7', display: 'block' }}>{title}</strong>
                <span className="xp-muted" style={{ fontSize: 12 }}>{sub}</span>
              </div>
              {idx < 3 && <ArrowRight size={14} color="#94a3b8" className="xp-hide-mobile" />}
            </React.Fragment>
          ))}
        </div>
      </Card>

      {/* KPIs */}
      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Unread Alerts</div>
            <div className="xp-kpi-val">{counts.unreadCount}</div>
            <div className="xp-kpi-sub">Needs attention</div>
          </div>
          <div className="xp-kpi-icon"><Bell size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Total in Inbox</div>
            <div className="xp-kpi-val">{counts.totalCount}</div>
            <div className="xp-kpi-sub">Up to 200 most recent</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#eff6ff', color: '#026ce7' }}><Megaphone size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Read / Reviewed</div>
            <div className="xp-kpi-val">{counts.readCount}</div>
            <div className="xp-kpi-sub">Cleared from badge</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><CheckCheck size={20} /></div>
        </div>
        <div className="xp-kpi" style={{ cursor: 'pointer' }} onClick={() => switchTab('alerts')}>
          <div>
            <div className="xp-kpi-label">Expiring Docs (90d)</div>
            <div className="xp-kpi-val">{expirySummary.expiringCount}</div>
            <div className="xp-kpi-sub">{expirySummary.expiredCount} expired · {expirySummary.totalTracked} tracked</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: expirySummary.expiringCount > 0 ? '#fef2f2' : '#f8fafc', color: expirySummary.expiringCount > 0 ? '#b91c1c' : '#64748b' }}>
            <FileWarning size={20} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="xp-row" style={{ gap: 8 }}>
        <Button variant={tab === 'inbox' ? 'primary' : 'secondary'} size="sm" onClick={() => switchTab('inbox')}>
          <Bell size={14} /> Inbox ({counts.unreadCount} unread)
        </Button>
        <Button variant={tab === 'alerts' ? 'primary' : 'secondary'} size="sm" onClick={() => switchTab('alerts')}>
          <FileWarning size={14} /> Document Expiry Alerts ({expirySummary.expiringCount})
        </Button>
      </div>

      {tab === 'inbox' ? (
        <Card
          title="Notification Inbox"
          subtitle="Filter by read status, category, or keyword."
          action={
            <Button variant="ghost" size="sm" onClick={loadInbox} loading={loading}>
              <RefreshCw size={14} /> Refresh
            </Button>
          }
        >
          {/* Filters */}
          <div className="xp-row" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <div className="xp-row" style={{ gap: 6 }}>
              {[
                { key: 'all', label: `All (${counts.totalCount})` },
                { key: 'unread', label: `Unread (${counts.unreadCount})` },
                { key: 'read', label: `Read (${counts.readCount})` },
              ].map((s) => (
                <Button
                  key={s.key}
                  size="sm"
                  variant={statusFilter === s.key ? 'primary' : 'secondary'}
                  onClick={() => setStatusFilter(s.key)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <div style={{ minWidth: 180 }}>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Categories' },
                  ...Object.entries(TYPE_META).map(([k, v]) => ({
                    value: k,
                    label: `${v.label}${counts.countsByType?.[k] ? ` (${counts.countsByType[k]})` : ''}`,
                  })),
                ]}
              />
            </div>
            <div style={{ flex: '1 1 200px', position: 'relative' }}>
              <Input
                placeholder="Search title or message..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                icon={Search}
              />
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 28, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={counts.totalCount === 0 ? "You're all caught up" : 'No matching notifications'}
              description={
                counts.totalCount === 0
                  ? 'New alerts from leave, claims, payroll, and announcements will appear here.'
                  : 'Try clearing your status, category, or search filters.'
              }
              action={
                counts.totalCount > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => { setStatusFilter('all'); setTypeFilter('all'); setSearchText(''); }}
                  >
                    Clear Filters
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={sendTest}>
                    <Send size={14} /> Send Test Alert
                  </Button>
                )
              }
            />
          ) : (
            <div className="xp-stack" style={{ gap: 10 }}>
              {items.map((n) => {
                const meta = TYPE_META[n.type] || TYPE_META.system;
                const Icon = meta.icon;
                const hasTarget = n.link && n.link.startsWith('/') && n.link !== '/dashboard/notifications';
                return (
                  <div
                    key={n.id}
                    className="xp-row-between"
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: n.readAt ? '#ffffff' : '#eff6ff',
                      border: `1px solid ${n.readAt ? '#e5e7eb' : '#bfdbfe'}`,
                      gap: 12,
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{ flex: '1 1 280px', cursor: hasTarget ? 'pointer' : 'default' }}
                      onClick={() => hasTarget && openNotification(n)}
                    >
                      <div className="xp-row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                        <Icon size={15} color={n.readAt ? '#64748b' : '#026ce7'} />
                        <strong>{n.title}</strong>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {!n.readAt && <Badge tone="primary">New</Badge>}
                      </div>
                      <p className="xp-muted" style={{ margin: '2px 0 0', fontSize: 13.5 }}>{n.message}</p>
                      <span className="xp-muted" style={{ fontSize: 12, display: 'inline-block', marginTop: 6 }} title={new Date(n.createdAt).toLocaleString()}>
                        {formatRelativeTime(n.createdAt)} · {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="xp-row" style={{ gap: 6 }}>
                      {hasTarget && (
                        <Button variant="secondary" size="sm" onClick={() => openNotification(n)}>
                          <ExternalLink size={13} /> Open
                        </Button>
                      )}
                      {!n.readAt && (
                        <Button variant="ghost" size="sm" onClick={() => markOneRead(n.id)} title="Mark as read">
                          <Check size={14} /> Read
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => deleteOne(n.id)} title="Delete notification">
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <Card
          title="Employee Document Expiry Alerts"
          subtitle="Tracks work passes, passports, identity documents, and compliance records."
          action={
            <div className="xp-row" style={{ gap: 8 }}>
              <Button variant="secondary" size="sm" onClick={loadExpiryAlerts} loading={loadingAlerts}>
                <RefreshCw size={14} /> Refresh
              </Button>
              {isAdmin && (
                <Button variant="primary" size="sm" onClick={triggerExpiryReminder} loading={notifyingExpiry}>
                  <Send size={14} /> Notify Admins (90d)
                </Button>
              )}
            </div>
          }
        >
          {loadingAlerts ? (
            <div style={{ padding: 28, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
          ) : expiryItems.length === 0 ? (
            <EmptyState
              icon={FileWarning}
              title="No document expiry dates tracked"
              description="Add work pass, passport, or compliance expiry dates in Employee profiles to monitor renewals here."
              action={
                <Link to="/dashboard/employees">
                  <Button variant="secondary" size="sm"><Users size={14} /> Go to Employees</Button>
                </Link>
              }
            />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="xp-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Document</th>
                    <th>Reference</th>
                    <th>Expiry Date</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {expiryItems.map((item) => {
                    const days = item.daysRemaining;
                    const tone = days < 0 ? 'danger' : days <= 30 ? 'danger' : days <= 90 ? 'warning' : 'success';
                    const label = days < 0 ? `Expired (${Math.abs(days)}d ago)` : `${days}d left`;
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.employeeName}</strong>
                          <div className="xp-muted" style={{ fontSize: 12 }}>{item.employeeId}{item.department ? ` · ${item.department}` : ''}</div>
                        </td>
                        <td>{item.documentType}</td>
                        <td className="xp-muted">{item.reference || '—'}</td>
                        <td>{item.expiryDate}</td>
                        <td><Badge tone={tone}>{label}</Badge></td>
                        <td style={{ textAlign: 'right' }}>
                          <Link to={`/dashboard/employees/${item.employeeId}/edit/personal`} state={{ profileOrigin }} className="xp-auth-link">
                            Update
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Send Alert / Announcement Modal (Admin) */}
      <Modal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        title="Send Alert or Announcement"
        subtitle="Deliver an in-app notification directly to your team."
        width={540}
      >
        <form onSubmit={handleSend} className="xp-stack" style={{ gap: 12 }}>
          <Select
            label="Audience"
            value={sendForm.target}
            onChange={(e) => setSendForm((f) => ({ ...f, target: e.target.value, employeeId: '' }))}
            options={[
              { value: 'all', label: 'All Company Members' },
              { value: 'admins', label: `HR Admins Only (${recipients.adminCount})` },
              { value: 'employee', label: 'Specific Employee' },
            ]}
          />
          {sendForm.target === 'employee' && (
            <Select
              label="Employee Recipient"
              required
              value={sendForm.employeeId}
              onChange={(e) => setSendForm((f) => ({ ...f, employeeId: e.target.value }))}
              options={[
                { value: '', label: 'Select employee...' },
                ...recipients.employees.map((emp) => ({
                  value: emp.employeeId,
                  label: `${emp.name} (${emp.employeeId})${emp.hasLogin ? '' : ' — No login yet'}`,
                  disabled: !emp.hasLogin,
                })),
              ]}
            />
          )}
          <div className="xp-grid-2">
            <Select
              label="Category"
              value={sendForm.type}
              onChange={(e) => setSendForm((f) => ({ ...f, type: e.target.value }))}
              options={Object.entries(TYPE_META).map(([k, v]) => ({ value: k, label: v.label }))}
            />
            <Select
              label="Destination Link"
              value={QUICK_LINKS.some((l) => l.value === sendForm.link) ? sendForm.link : '/dashboard/notifications'}
              onChange={(e) => setSendForm((f) => ({ ...f, link: e.target.value }))}
              options={QUICK_LINKS}
            />
          </div>
          <Input
            label="Title"
            required
            maxLength={160}
            placeholder="e.g. Payroll Cutoff Reminder"
            value={sendForm.title}
            onChange={(e) => setSendForm((f) => ({ ...f, title: e.target.value }))}
          />
          <div>
            <label className="xp-label">Message *</label>
            <textarea
              className="xp-input"
              rows={4}
              required
              maxLength={1000}
              placeholder="Write a clear message for the recipient(s)..."
              value={sendForm.message}
              onChange={(e) => setSendForm((f) => ({ ...f, message: e.target.value }))}
              style={{ resize: 'vertical', padding: '10px 12px' }}
            />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
            <Button variant="ghost" type="button" onClick={() => setSendOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={sending}>
              <Send size={14} /> Send Notification
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clear Confirmation Modal */}
      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear Notifications"
        subtitle="Choose whether to remove only read alerts or clear your entire inbox."
        width={460}
      >
        <div className="xp-stack" style={{ gap: 12 }}>
          <p className="xp-muted" style={{ margin: 0, fontSize: 13.5 }}>
            You currently have <strong>{counts.unreadCount} unread</strong> and <strong>{counts.readCount} read</strong> notification(s).
            This action cannot be undone.
          </p>
          <div className="xp-row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
            <Button variant="ghost" onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button
              variant="secondary"
              disabled={counts.readCount === 0}
              loading={clearing}
              onClick={() => handleClear(true)}
            >
              Clear Read Only ({counts.readCount})
            </Button>
            <Button
              variant="danger"
              loading={clearing}
              onClick={() => handleClear(false)}
            >
              Clear All ({counts.totalCount})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
