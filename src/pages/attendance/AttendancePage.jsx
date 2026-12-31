import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, LogIn, LogOut, Settings, Users, Navigation, RefreshCw, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Modal, Drawer, Input, Select } from '../../components/ui/UIKit.jsx';

export default function AttendancePage() {
  const { user, showToast } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const [overview, setOverview] = useState(null);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [punching, setPunching] = useState(false);
  const [earlyModal, setEarlyModal] = useState(false);
  const [earlyReason, setEarlyReason] = useState('');
  const [geoWarning, setGeoWarning] = useState(null);

  // Manage Sites & Assign Employees
  const [manageOpen, setManageOpen] = useState(false);
  const [configLocations, setConfigLocations] = useState([]);
  const [configSites, setConfigSites] = useState({}); // keyed by location_id
  const [configEmployees, setConfigEmployees] = useState([]);
  const [siteMembers, setSiteMembers] = useState([]);
  const [savingSites, setSavingSites] = useState(false);

  const [assignSite, setAssignSite] = useState(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [memberDates, setMemberDates] = useState({}); // { [empId]: { effectiveFrom, effectiveTo } }
  const [savingAssign, setSavingAssign] = useState(false);

  // Daily Multi-Site Visit Summary & Gaps
  const [summaryDate, setSummaryDate] = useState(new Date().toISOString().slice(0, 10));
  const [dailySummaries, setDailySummaries] = useState([]);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const loadDailySummary = async (targetDate = summaryDate) => {
    setLoadingSummary(true);
    try {
      const r = await api.get(`/api/v1/hrms/v2/attendance/daily-summary?date=${targetDate}`);
      if (r.data?.success) setDailySummaries(r.data.summaries || []);
    } catch {
      setDailySummaries([]);
    } finally {
      setLoadingSummary(false);
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const [ovRes, meRes] = await Promise.all([
        api.get('/api/v1/hrms/attendance/overview'),
        api.get('/api/v1/hrms/attendance/me'),
      ]);
      if (ovRes.data?.success) setOverview(ovRes.data);
      if (meRes.data?.success) setMe(meRes.data);
    } finally {
      setLoading(false);
    }
    loadDailySummary(summaryDate);
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { loadDailySummary(summaryDate); }, [summaryDate]);

  const openManageSites = async () => {
    setManageOpen(true);
    try {
      const res = await api.get('/api/v1/hrms/attendance/sites/config');
      const locs = res.data?.locations || [];
      const configured = res.data?.configuredSites || [];
      const map = {};
      locs.forEach((loc) => {
        const existing = configured.find((s) => s.location_id === loc.id);
        map[loc.id] = {
          id: existing?.id || null,
          locationId: loc.id,
          enabled: Boolean(existing),
          mode: existing?.attendance_mode || 'GPS',
          radiusM: existing?.radius_m ?? 25,
          startTime: existing?.start_time || '09:00',
          endTime: existing?.end_time || '18:00',
          requiredHours: existing?.required_hours ?? 8,
          gracePeriodMinutes: existing?.grace_period_minutes ?? 15,
          managerEmployeeId: existing?.manager_employee_id || 'EMP-001',
        };
      });
      setConfigLocations(locs);
      setConfigSites(map);
      setConfigEmployees(res.data?.employees || []);
      setSiteMembers(res.data?.siteMembers || []);
    } catch {
      showToast('Failed to load site configuration.', 'error');
    }
  };

  const updateConfigRow = (locId, patch) => {
    setConfigSites((prev) => ({
      ...prev,
      [locId]: { ...prev[locId], ...patch },
    }));
  };

  const saveSitesConfig = async () => {
    setSavingSites(true);
    try {
      const payload = Object.values(configSites).filter((s) => s.enabled || s.id);
      const res = await api.put('/api/v1/hrms/attendance/sites/config', { sites: payload });
      if (!res.data?.success) return showToast(res.data?.message || 'Save failed.', 'error');
      showToast('Attendance sites saved!', 'success');
      setManageOpen(false);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save attendance sites.', 'error');
    } finally {
      setSavingSites(false);
    }
  };

  const openAssignEmployees = async (site) => {
    setAssignSite(site);
    try {
      const res = await api.get('/api/v1/hrms/attendance/sites/config');
      setConfigEmployees(res.data?.employees || []);
      const siteRows = (res.data?.siteMembers || []).filter((m) => String(m.site_id) === String(site.id));
      setSelectedEmpIds(siteRows.map((m) => m.employee_id));
      const dMap = {};
      for (const m of siteRows) {
        dMap[m.employee_id] = {
          effectiveFrom: m.effective_from ? String(m.effective_from).slice(0, 10) : '',
          effectiveTo: m.effective_to ? String(m.effective_to).slice(0, 10) : '',
        };
      }
      setMemberDates(dMap);
    } catch {
      showToast('Failed to load employee list.', 'error');
    }
  };

  const toggleEmployee = (empId) => {
    setSelectedEmpIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const saveAssignedEmployees = async () => {
    if (!assignSite) return;
    setSavingAssign(true);
    try {
      const members = selectedEmpIds.map((employeeId) => ({
        employeeId,
        effectiveFrom: memberDates[employeeId]?.effectiveFrom || null,
        effectiveTo: memberDates[employeeId]?.effectiveTo || null,
      }));
      const res = await api.put(`/api/v1/hrms/attendance/sites/${assignSite.id}/members`, {
        members,
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Assignment failed.', 'error');
      showToast(`Updated ${selectedEmpIds.length} employee(s) for ${assignSite.name}.`, 'success');
      setAssignSite(null);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to assign employees.', 'error');
    } finally {
      setSavingAssign(false);
    }
  };

  const getBrowserCoords = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

  const punchIn = async () => {
    setPunching(true);
    setGeoWarning(null);
    try {
      const coords = await getBrowserCoords();
      const res = await api.post('/api/v1/hrms/attendance/punch-in', {
        siteName: me?.site?.name || 'Headquarters',
        siteId: me?.site?.id,
        ...(coords || {}),
      });
      if (!res.data?.success) {
        if (res.data?.code === 'OUTSIDE_GEOFENCE') {
          setGeoWarning(res.data);
        }
        return showToast(res.data?.message || 'Punch in failed.', 'error');
      }
      showToast('Punched in successfully!', 'success');
      load();
    } finally {
      setPunching(false);
    }
  };

  const punchOut = async (reason = '') => {
    setPunching(true);
    try {
      const res = await api.post('/api/v1/hrms/attendance/punch-out', { earlyReason: reason });
      if (!res.data?.success) return showToast(res.data?.message || 'Punch out failed.', 'error');
      showToast('Punched out successfully!', 'success');
      setEarlyModal(false);
      setEarlyReason('');
      load();
    } finally {
      setPunching(false);
    }
  };

  const hasIn = Boolean(me?.today?.check_in);
  const hasOut = Boolean(me?.today?.check_out);

  return (
    <div className="xp-stack" style={{ gap: 20 }}>
      <div className="xp-page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Attendance</h1>
          <p>Live site presence, punch logs, site geofences, and employee assignments for {overview?.date || 'today'}.</p>
        </div>
        <div className="xp-row">
          <Button variant="ghost" size="sm" onClick={load} loading={loading}>
            <RefreshCw size={14} /> Refresh
          </Button>
          {isAdmin && (
            <Button variant="secondary" size="sm" onClick={openManageSites}>
              <Settings size={15} /> Manage Sites
            </Button>
          )}
          {!hasIn && (
            <Button size="sm" onClick={punchIn} loading={punching}><LogIn size={15} /> Punch In</Button>
          )}
          {hasIn && !hasOut && (
            <Button size="sm" variant="danger" onClick={() => setEarlyModal(true)} loading={punching}><LogOut size={15} /> Punch Out</Button>
          )}
          {hasIn && hasOut && (
            <Badge tone="success">Shift Completed</Badge>
          )}
        </div>
      </div>

      {geoWarning && (
        <div className="xp-card" style={{ background: '#fef2f2', borderColor: '#fecaca', padding: 16 }}>
          <div className="xp-row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ color: '#b91c1c' }}>Outside Geofence ({geoWarning.allowedRadiusM}m required)</strong>
              <p className="xp-muted" style={{ color: '#7f1d1d', margin: '4px 0 0' }}>{geoWarning.message}</p>
            </div>
            {geoWarning.siteLatitude != null && geoWarning.siteLongitude != null && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${geoWarning.siteLatitude},${geoWarning.siteLongitude}&travelmode=walking`}
                target="_blank"
                rel="noreferrer"
                className="xp-btn xp-btn--primary xp-btn--sm"
              >
                <Navigation size={14} /> Get Directions
              </a>
            )}
          </div>
        </div>
      )}

      <div className="xp-grid-3">
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Present Today</div><div className="xp-kpi-val">{overview?.totalPresent ?? 0}</div></div>
          <div className="xp-kpi-icon"><Clock size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Currently Active</div>
            <div className="xp-kpi-val">{overview?.totalActive ?? 0}</div>
            {(overview?.totalStale || 0) > 0 && (
              <div className="xp-kpi-sub" style={{ color: '#b45309' }}>
                {overview.totalStale} stale (&gt;12h open)
              </div>
            )}
          </div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><MapPin size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div><div className="xp-kpi-label">Configured Sites</div><div className="xp-kpi-val">{overview?.sites?.length ?? 0}</div></div>
          <div className="xp-kpi-icon"><Settings size={20} /></div>
        </div>
      </div>

      <Card
        title="Attendance Sites & Assigned Employees"
        subtitle="Only employees assigned here see the site in My Sites on the Expo mobile app."
        action={
          isAdmin && (
            <Button variant="secondary" size="sm" onClick={openManageSites}>
              <Settings size={14} /> Enable / Edit Sites
            </Button>
          )
        }
      >
        {(overview?.sites || []).length === 0 ? (
          <div className="xp-muted" style={{ padding: '12px 0' }}>
            No attendance sites enabled yet. First add a location in{' '}
            <Link to="/dashboard/settings/company/locations" className="xp-auth-link">Settings → Locations</Link>, then click <strong>Manage Sites</strong>.
          </div>
        ) : (
          <div className="xp-grid-3">
            {overview.sites.map((s) => (
              <div key={s.id} className="xp-card xp-stack" style={{ gap: 10, padding: 16 }}>
                <div className="xp-row-between">
                  <strong>{s.name}</strong>
                  <Badge tone={s.mode === 'MANUAL' ? 'neutral' : 'primary'}>{s.mode || 'GPS'}</Badge>
                </div>
                <div className="xp-muted" style={{ fontSize: 12 }}>
                  Lat: <strong>{s.latitude != null ? Number(s.latitude).toFixed(5) : '—'}</strong> · Lng: <strong>{s.longitude != null ? Number(s.longitude).toFixed(5) : '—'}</strong>
                </div>
                <div className="xp-muted" style={{ fontSize: 12 }}>
                  Radius: <strong>{s.radiusM}m</strong> · Shift: {s.startTime}–{s.endTime} · Assigned: <strong>{s.assignedCount}</strong> · Active: <strong>{s.activeCount ?? 0}</strong>
                  {(s.staleCount || 0) > 0 && (
                    <span style={{ color: '#b45309', marginLeft: 6 }}>· <strong>{s.staleCount} stale</strong></span>
                  )}
                </div>
                <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {isAdmin && (
                    <Button variant="secondary" size="sm" onClick={() => openAssignEmployees(s)}>
                      <Users size={14} /> Assign ({s.assignedCount})
                    </Button>
                  )}
                  {s.latitude != null && s.longitude != null && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}&travelmode=walking`}
                      target="_blank"
                      rel="noreferrer"
                      className="xp-btn xp-btn--secondary xp-btn--sm"
                    >
                      <Navigation size={13} /> Directions
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Recent Clocks" subtitle="Newest check-ins and check-outs across mobile and web">
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : (
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Site</th>
                  <th>Source</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.recentClocks || []).map((c, idx) => (
                  <tr key={c.eventId || `${c.employeeId}-${idx}`}>
                    <td><strong>{c.employeeName}</strong><div className="xp-muted" style={{ fontSize: 12 }}>{c.employeeId}</div></td>
                    <td>{c.siteName}</td>
                    <td>
                      <Badge tone={c.source === 'MOBILE' ? 'primary' : 'neutral'}>
                        {c.source === 'MOBILE' ? `Mobile ${c.mode || 'GPS'}` : 'Web'}
                      </Badge>
                    </td>
                    <td>{c.checkIn ? new Date(c.checkIn).toLocaleTimeString() : '—'}</td>
                    <td>{c.checkOut ? new Date(c.checkOut).toLocaleTimeString() : '—'}</td>
                    <td>
                      {c.isStale ? (
                        <Badge tone="danger">Stale (&gt;12h)</Badge>
                      ) : c.verificationStatus === 'needs_review' ? (
                        <Badge tone="warning">Needs Review</Badge>
                      ) : (
                        <Badge tone={c.checkOut ? 'neutral' : 'success'}>
                          {c.checkOut ? (c.earlyOut ? 'Early Out' : 'Completed') : 'On Site'}
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
                {(!overview?.recentClocks || overview.recentClocks.length === 0) && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: 28 }}>No attendance records yet today. Click &ldquo;Punch In&rdquo; to record your first check-in.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Daily Multi-Site Visit Timeline & Inter-Site Gaps */}
      <Card
        title="Daily Multi-Site Timeline & Gaps"
        subtitle="Sums completed non-overlapping site visits per employee (inter-site gaps excluded from site hours)."
        action={
          <div style={{ width: 165 }}>
            <Input type="date" value={summaryDate} onChange={(e) => setSummaryDate(e.target.value)} />
          </div>
        }
      >
        {loadingSummary ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : dailySummaries.length === 0 ? (
          <div className="xp-muted" style={{ padding: '12px 0' }}>No site visits recorded for {summaryDate}.</div>
        ) : (
          <div className="xp-stack" style={{ gap: 14 }}>
            {dailySummaries.map((sum) => (
              <div key={sum.employeeId} style={{ padding: 14, borderRadius: 14, background: '#f8fafc', border: '1px solid #e5e7eb' }}>
                <div className="xp-row-between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                  <div className="xp-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <strong>{sum.employeeName}</strong>
                    <span className="xp-muted" style={{ fontSize: 12 }}>{sum.employeeId}</span>
                    {sum.staleCount > 0 && <Badge tone="danger"><AlertTriangle size={11} style={{ marginRight: 4, verticalAlign: -1 }} />{sum.staleCount} Stale</Badge>}
                    {sum.incompleteCount > 0 && <Badge tone="warning">{sum.incompleteCount} Incomplete</Badge>}
                    {sum.hasOverlaps && <Badge tone="warning">Overlap Flagged</Badge>}
                  </div>
                  <div className="xp-row" style={{ gap: 8 }}>
                    <Badge tone="neutral">{sum.totalGapMinutes}m gap excluded</Badge>
                    <Badge tone="success">Total: {sum.totalSiteHours.toFixed(1)}h</Badge>
                  </div>
                </div>
                <div className="xp-row" style={{ flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  {sum.visits.map((v, idx) => (
                    <React.Fragment key={v.id || idx}>
                      {v.precedingGapMinutes > 0 && (
                        <span style={{ fontSize: 11.5, color: '#64748b', padding: '4px 8px', borderRadius: 999, border: '1px dashed #cbd5e1', background: '#fff' }}>
                          {v.precedingGapMinutes}m gap
                        </span>
                      )}
                      <div
                        style={{
                          padding: '6px 12px',
                          borderRadius: 10,
                          fontSize: 12.5,
                          background: v.isStale ? '#fef2f2' : v.isIncomplete ? '#fffbeb' : '#eff6ff',
                          border: `1px solid ${v.isStale ? '#fecaca' : v.isIncomplete ? '#fde68a' : '#bfdbfe'}`,
                          color: v.isStale ? '#b91c1c' : v.isIncomplete ? '#92400e' : '#1d4ed8',
                        }}
                      >
                        <strong>{v.siteName}</strong> · {v.clockInAt ? new Date(v.clockInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        {' – '}
                        {v.clockOutAt ? new Date(v.clockOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Open'}
                        {' '}
                        ({v.siteHours != null ? `${v.siteHours.toFixed(1)}h` : v.isStale ? `Stale ${v.openHours}h` : 'Open'})
                        {v.gpsAccuracyM != null && v.gpsAccuracyM > 50 && (
                          <span style={{ marginLeft: 6, color: '#b45309' }}>[GPS ±{Math.round(v.gpsAccuracyM)}m]</span>
                        )}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Manage Attendance Sites Drawer */}
      <Drawer
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        title="Manage Attendance Sites"
        subtitle="Enable saved company locations as attendance sites and configure GPS/Manual mode."
        width={600}
      >
        <div className="xp-stack">
          {configLocations.length === 0 ? (
            <div className="xp-muted">
              No locations found. Add a location with Latitude &amp; Longitude under{' '}
              <Link to="/dashboard/settings/company/locations" className="xp-auth-link">Settings → Locations</Link> first.
            </div>
          ) : (
            configLocations.map((loc) => {
              const cfg = configSites[loc.id];
              if (!cfg) return null;
              const assignedCount = siteMembers.filter((m) => cfg.id && String(m.site_id) === String(cfg.id)).length;
              return (
                <div key={loc.id} className="xp-card xp-stack" style={{ gap: 12, padding: 16 }}>
                  <div className="xp-row-between">
                    <label className="xp-row" style={{ cursor: 'pointer', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) => updateConfigRow(loc.id, { enabled: e.target.checked })}
                      />
                      <span>{loc.name}</span>
                    </label>
                    <Badge tone={cfg.enabled ? 'success' : 'neutral'}>
                      {cfg.enabled ? `${assignedCount} assigned` : 'Disabled'}
                    </Badge>
                  </div>
                  <div className="xp-muted" style={{ fontSize: 12 }}>
                    Lat: {loc.latitude ?? '—'} · Lng: {loc.longitude ?? '—'}{' '}
                    <Link to="/dashboard/settings/company/locations" className="xp-auth-link" style={{ marginLeft: 8 }}>
                      Edit coords
                    </Link>
                  </div>
                  {cfg.enabled && (
                    <div className="xp-grid-2">
                      <Select
                        label="Attendance Mode"
                        value={cfg.mode}
                        onChange={(e) => updateConfigRow(loc.id, { mode: e.target.value })}
                        options={['GPS', 'MANUAL']}
                      />
                      <Input
                        type="number"
                        label="Geofence Radius (m)"
                        value={cfg.radiusM}
                        onChange={(e) => updateConfigRow(loc.id, { radiusM: e.target.value })}
                      />
                      <Input
                        type="time"
                        label="Shift Start"
                        value={cfg.startTime}
                        onChange={(e) => updateConfigRow(loc.id, { startTime: e.target.value })}
                      />
                      <Input
                        type="time"
                        label="Shift End"
                        value={cfg.endTime}
                        onChange={(e) => updateConfigRow(loc.id, { endTime: e.target.value })}
                      />
                      <Input
                        type="number"
                        label="Grace Period (min)"
                        value={cfg.gracePeriodMinutes}
                        onChange={(e) => updateConfigRow(loc.id, { gracePeriodMinutes: e.target.value })}
                      />
                      <Select
                        label="Site Manager"
                        value={cfg.managerEmployeeId}
                        onChange={(e) => updateConfigRow(loc.id, { managerEmployeeId: e.target.value })}
                        options={configEmployees.map((emp) => ({ value: emp.id, label: `${emp.name} (${emp.id})` }))}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div className="xp-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="secondary" onClick={() => setManageOpen(false)}>Cancel</Button>
            <Button loading={savingSites} onClick={saveSitesConfig}>Save Sites</Button>
          </div>
        </div>
      </Drawer>

      {/* Assign Employees Modal */}
      <Modal
        open={Boolean(assignSite)}
        onClose={() => setAssignSite(null)}
        title={`Assign Employees — ${assignSite?.name || ''}`}
        subtitle="Selected employees will see this site (with its coordinates & mode) in the mobile app."
      >
        <div className="xp-stack">
          <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {configEmployees.map((emp) => {
              const checked = selectedEmpIds.includes(emp.id);
              const dates = memberDates[emp.id] || { effectiveFrom: '', effectiveTo: '' };
              return (
                <div
                  key={emp.id}
                  style={{ padding: '10px 12px', borderRadius: 10, border: `1px solid ${checked ? '#bfdbfe' : '#e5e7eb'}`, background: checked ? '#f8fbff' : '#fff' }}
                >
                  <label className="xp-row" style={{ cursor: 'pointer' }}>
                    <input type="checkbox" checked={checked} onChange={() => toggleEmployee(emp.id)} />
                    <div>
                      <strong style={{ display: 'block', fontSize: 13.5 }}>{emp.name}</strong>
                      <span className="xp-muted" style={{ fontSize: 12 }}>{emp.id} · {emp.role || 'Employee'}</span>
                    </div>
                  </label>
                  {checked && (
                    <div className="xp-grid-2" style={{ marginTop: 8, gap: 8 }}>
                      <Input
                        type="date"
                        label="Effective From (Optional)"
                        value={dates.effectiveFrom}
                        onChange={(e) => setMemberDates((prev) => ({ ...prev, [emp.id]: { ...dates, effectiveFrom: e.target.value } }))}
                      />
                      <Input
                        type="date"
                        label="Effective To (Optional)"
                        value={dates.effectiveTo}
                        onChange={(e) => setMemberDates((prev) => ({ ...prev, [emp.id]: { ...dates, effectiveTo: e.target.value } }))}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setAssignSite(null)}>Cancel</Button>
            <Button loading={savingAssign} onClick={saveAssignedEmployees}>
              Save Assignments ({selectedEmpIds.length})
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={earlyModal} onClose={() => setEarlyModal(false)} title="Confirm Punch Out" subtitle="Add a note if you are leaving before completing your shift.">
        <div className="xp-stack">
          <Input id="reason" label="Reason (optional)" placeholder="e.g. Medical appointment" value={earlyReason} onChange={(e) => setEarlyReason(e.target.value)} />
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setEarlyModal(false)}>Cancel</Button>
            <Button variant="danger" loading={punching} onClick={() => punchOut(earlyReason)}>Confirm Punch Out</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
