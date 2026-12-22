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
        .bindPopup(`<strong>${s.name}</strong><br/>${s.activeCount} active on site`);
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
          <div className="xp-stack" style={{ marginTop: 12, gap: 8 }}>
            {(data?.liveSites || []).slice(0, 4).map((s) => (
              <div key={s.id} className="xp-row-between" style={{ fontSize: 13 }}>
                <span className="xp-row"><MapPin size={14} color="#007aff" /> <strong>{s.name}</strong></span>
                <Badge tone={s.activeCount > 0 ? 'success' : 'neutral'}>{s.activeCount} active</Badge>
              </div>
            ))}
            {(!data?.liveSites || data.liveSites.length === 0) && (
              <span className="xp-muted">Add locations under Settings → Company → Locations to display pins.</span>
            )}
          </div>
        </Card>

        <Card title="Daily Attendance Overview" subtitle="Check-ins over the past 7 days">
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 190, paddingTop: 16 }}>
            {(data?.weeklyAttendance || []).map((day) => {
              const pct = Math.max(6, Math.round((day.present / maxPresent) * 100));
              return (
                <div key={day.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: '#374151' }}>{day.present}</span>
                  <div style={{ width: '100%', maxWidth: 42, height: `${pct}%`, background: 'linear-gradient(180deg, #007aff, #60a5fa)', borderRadius: '8px 8px 4px 4px' }} />
                  <span style={{ fontSize: 11.5, color: '#6b7280' }}>{day.label}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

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
