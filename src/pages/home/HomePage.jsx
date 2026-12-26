import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { Users, MapPin, ShieldCheck, AlertTriangle, CalendarCheck, Building2, ArrowRight } from 'lucide-react';
import { api } from '../../api/client.js';
import { Card, Badge, Avatar } from '../../components/ui/UIKit.jsx';

function LiveSitesMap({ sites }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!mapEl.current) return;
    if (!mapRef.current) {
      mapRef.current = L.map(mapEl.current, { zoomControl: true, attributionControl: false }).setView([1.3521, 103.8198], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(mapRef.current);
    }
    const map = mapRef.current;
    const markers = [];
    const validSites = sites.filter((s) => s.latitude != null && s.longitude != null);
    validSites.forEach((s) => {
      const m = L.circleMarker([Number(s.latitude), Number(s.longitude)], {
        radius: 9,
        fillColor: s.activeCount > 0 ? '#059669' : '#007aff',
        color: '#fff',
        weight: 2,
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindPopup(`<strong>${s.name}</strong><br/>${s.assignedCount || 0} assigned · ${s.activeCount || 0} on site`);
      markers.push(m);
    });
    if (validSites.length > 0) {
      const bounds = L.latLngBounds(validSites.map((s) => [Number(s.latitude), Number(s.longitude)]));
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
    }
    return () => {
      markers.forEach((m) => m.remove());
    };
  }, [sites]);

  return <div ref={mapEl} style={{ width: '100%', height: 220, borderRadius: 12, overflow: 'hidden', background: '#e5e7eb' }} />;
}

export default function HomePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api.get('/api/v1/hrms/home/overview')
      .then((res) => { if (res.data?.success) setData(res.data); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, []);

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>;
  }

  const maxPresent = Math.max(1, ...(data?.weeklyAttendance || []).map((w) => w.present));

  return (
    <div className="xp-stack" style={{ gap: 20 }}>
      <div className="xp-page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Overview</h1>
          <p>Real-time workforce snapshot for {data?.company?.name || 'your company'}.</p>
        </div>
        <Link to="/dashboard/attendance" className="xp-btn xp-btn--primary xp-btn--sm">
          Open Attendance <ArrowRight size={14} />
        </Link>
      </div>

      <div className="xp-grid-4">
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Total Employees</div>
            <div className="xp-kpi-val">{data?.totalEmployees ?? 0}</div>
            <div className="xp-kpi-sub">Active roster members</div>
          </div>
          <div className="xp-kpi-icon"><Users size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Present Today</div>
            <div className="xp-kpi-val">{data?.presentToday ?? 0}</div>
            <div className="xp-kpi-sub">Clocked in today</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}><CalendarCheck size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Expiry Alerts</div>
            <div className="xp-kpi-val">{data?.expiryAlertCount ?? 0}</div>
            <div className="xp-kpi-sub">Docs expiring within 90d</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#fffbeb', color: '#b45309' }}><AlertTriangle size={20} /></div>
        </div>
        <div className="xp-kpi">
          <div>
            <div className="xp-kpi-label">Active Sessions</div>
            <div className="xp-kpi-val">{data?.security?.activeSessions ?? 0}</div>
            <div className="xp-kpi-sub">{data?.security?.totpCount || 0} TOTP · {data?.security?.passkeyCount || 0} Passkeys</div>
          </div>
          <div className="xp-kpi-icon" style={{ background: '#f5f3ff', color: '#6d28d9' }}><ShieldCheck size={20} /></div>
        </div>
      </div>

      <div className="xp-grid-2">
        <Card
          title="Live Sites"
          subtitle="Active pins from company locations"
          action={<Link to="/dashboard/sites" className="xp-auth-link">View all</Link>}
        >
          <LiveSitesMap sites={data?.liveSites || []} />
          <div className="xp-stack" style={{ marginTop: 12, gap: 10 }}>
            {(data?.liveSites || []).slice(0, 4).map((s) => (
              <div key={s.id} style={{ paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
                <div className="xp-row-between" style={{ fontSize: 13 }}>
                  <span className="xp-row"><MapPin size={14} color="#007aff" /> <strong>{s.name}</strong></span>
                  <div className="xp-row" style={{ gap: 6 }}>
                    <Badge tone="neutral">{s.assignedCount || 0} assigned</Badge>
                    <Badge tone={s.activeCount > 0 ? 'success' : 'neutral'}>{s.activeCount || 0} active</Badge>
                  </div>
                </div>
                {(s.assignedEmployees || []).length > 0 && (
                  <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {s.assignedEmployees.slice(0, 6).map((emp) => (
                      <span
                        key={emp.id}
                        className="xp-row"
                        style={{
                          gap: 4,
                          fontSize: 11.5,
                          background: emp.onSiteNow ? '#ecfdf5' : '#f8fafc',
                          border: `1px solid ${emp.onSiteNow ? '#bbf7d0' : '#e2e8f0'}`,
                          color: emp.onSiteNow ? '#065f46' : '#334155',
                          padding: '2px 8px 2px 3px',
                          borderRadius: 999,
                        }}
                      >
                        <Avatar name={emp.name} src={emp.avatar} size={18} />
                        <span>{emp.name}</span>
                      </span>
                    ))}
                    {s.assignedEmployees.length > 6 && (
                      <span className="xp-muted" style={{ fontSize: 11.5 }}>
                        +{s.assignedEmployees.length - 6} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {(!data?.liveSites || data.liveSites.length === 0) && (
              <span className="xp-muted">Add locations under Settings → Company → Locations to display pins.</span>
            )}
          </div>
        </Card>

        <Card title="Daily Attendance Overview" subtitle="Check-ins over the past 7 days">
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 210, paddingTop: 12 }}>
            {(data?.weeklyAttendance || []).map((day) => {
              const pct = day.present > 0 ? Math.max(12, Math.round((day.present / maxPresent) * 100)) : 4;
              return (
                <div key={day.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, height: '100%' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: day.present > 0 ? '#0f172a' : '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                    {day.present}
                  </span>
                  <div className="xp-bar-track">
                    <div
                      className="xp-bar-fill"
                      style={{
                        height: `${pct}%`,
                        opacity: day.present > 0 ? 1 : 0.3,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>{day.label}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card
        title="Employee Site Allocation"
        subtitle="See which site each employee is assigned to and their live check-in status today."
        action={
          <div className="xp-row" style={{ gap: 12 }}>
            <Link to="/dashboard/employees" className="xp-auth-link">Assign in Employees</Link>
            <Link to="/dashboard/attendance" className="xp-auth-link">Attendance</Link>
          </div>
        }
      >
        <div className="xp-table-wrap" style={{ border: 'none' }}>
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department / Role</th>
                <th>Assigned Site</th>
                <th>Today</th>
              </tr>
            </thead>
            <tbody>
              {(data?.employeeLocations || []).map((emp) => (
                <tr key={emp.id}>
                  <td>
                    <div className="xp-row">
                      <Avatar name={emp.name} src={emp.avatar} size={30} />
                      <div>
                        <strong style={{ display: 'block', color: '#0f172a', fontSize: 13.5 }}>{emp.name}</strong>
                        <span className="xp-muted" style={{ fontSize: 11.5 }}>{emp.id}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{emp.department || 'Unassigned'}</div>
                    <div className="xp-muted" style={{ fontSize: 11.5 }}>{emp.role || '—'}</div>
                  </td>
                  <td>
                    {(emp.assignedSites || []).length > 0 ? (
                      <div className="xp-row" style={{ gap: 4, flexWrap: 'wrap' }}>
                        {emp.assignedSites.map((s) => (
                          <Badge key={s.id} tone="primary">
                            <MapPin size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
                            {s.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <Badge tone="neutral">Unassigned</Badge>
                    )}
                  </td>
                  <td>
                    {emp.attendanceStatus === 'on_site' ? (
                      <Badge tone="success">
                        On Site{emp.todaySite ? ` · ${emp.todaySite}` : ''}
                      </Badge>
                    ) : emp.attendanceStatus === 'completed' ? (
                      <Badge tone="neutral">
                        Completed{emp.todaySite ? ` · ${emp.todaySite}` : ''}
                      </Badge>
                    ) : (
                      <Badge tone="warning">Not Checked In</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {(!data?.employeeLocations || data.employeeLocations.length === 0) && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>
                    No employees found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="xp-grid-3">
        <Card title="Employees by Category" subtitle="Residency & work pass breakdown">
          <div className="xp-stack" style={{ gap: 10 }}>
            {(data?.categories || []).map((c) => (
              <div key={c.label} className="xp-row-between">
                <span style={{ fontSize: 13.5 }}>{c.label}</span>
                <Badge tone="neutral">{c.count}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Teams"
          subtitle="Departments by headcount"
          action={<Link to="/dashboard/departments" className="xp-auth-link">Manage</Link>}
        >
          <div className="xp-stack" style={{ gap: 10 }}>
            {(data?.teams || []).slice(0, 6).map((t) => (
              <Link key={t.id} to={`/dashboard/departments/${t.id}`} className="xp-row-between" style={{ padding: '4px 0' }}>
                <span className="xp-row"><Building2 size={15} color="#007aff" /> <strong>{t.name}</strong></span>
                <span className="xp-muted">{t.count} members</span>
              </Link>
            ))}
            {(!data?.teams || data.teams.length === 0) && (
              <span className="xp-muted">No departments created yet.</span>
            )}
          </div>
        </Card>

        <Card title="Recent Activity" subtitle="Latest check-ins & onboarding">
          <div className="xp-stack" style={{ gap: 12 }}>
            {(data?.recentActivity || []).map((a, idx) => (
              <div key={idx} className="xp-row" style={{ alignItems: 'flex-start' }}>
                <Avatar name={a.title} size={30} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{a.title}</div>
                  <div className="xp-muted" style={{ fontSize: 12 }}>{a.subtitle}</div>
                </div>
              </div>
            ))}
            {(!data?.recentActivity || data.recentActivity.length === 0) && (
              <span className="xp-muted">No recent activity yet.</span>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
