import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { format } from 'date-fns';
import { ArrowUpRight, Building2, ChevronLeft, ChevronRight, MapPin, User } from 'lucide-react';
import { api } from '../../api/client.js';
import { Avatar, Badge } from '../../components/ui/UIKit.jsx';
import '../../styles/home-page.scss';

const CATEGORY_COLORS = {
  PR: '#ff3b30',
  Citizen: '#ff9500',
  EP: '#34c759',
  'S Pass': '#007aff',
  'Work Permit': '#5856d6',
  Other: '#9ca3af',
};

const GAUGE = { cx: 150, cy: 150, outer: 138, inner: 112, corner: 5, gapDeg: 2.5 };

function arcPath(fromDeg, toDeg) {
  const { cx, cy, outer, inner } = GAUGE;
  const start = fromDeg * Math.PI / 180;
  const end = toDeg * Math.PI / 180;
  const corner = Math.min(GAUGE.corner, (end - start) * inner / 3);
  const outerTrim = corner / outer;
  const innerTrim = corner / inner;
  const point = (radius, angle) => {
    return `${(cx + radius * Math.cos(angle)).toFixed(3)} ${(cy + radius * Math.sin(angle)).toFixed(3)}`;
  };

  return [
    `M ${point(outer, start + outerTrim)}`,
    `A ${outer} ${outer} 0 0 1 ${point(outer, end - outerTrim)}`,
    `Q ${point(outer, end)} ${point(outer - corner, end)}`,
    `L ${point(inner + corner, end)}`,
    `Q ${point(inner, end)} ${point(inner, end - innerTrim)}`,
    `A ${inner} ${inner} 0 0 0 ${point(inner, start + innerTrim)}`,
    `Q ${point(inner, start)} ${point(inner + corner, start)}`,
    `L ${point(outer - corner, start)}`,
    `Q ${point(outer, start)} ${point(outer, start + outerTrim)} Z`,
  ].join(' ');
}

function firstName(full) {
  return (full || '').trim().split(/\s+/)[0] || full;
}

function initials(full) {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

function photo(avatar) {
  return avatar && !avatar.includes('default-user-profile') && /^(https?:|data:image|\/)/i.test(avatar) ? avatar : null;
}

function ringOffset(percentage) {
  return 100 - Math.max(0, Math.min(100, percentage ?? 0));
}

function dayLabelDate(iso) {
  return new Date(`${iso}T00:00:00`);
}

function normalizeOverview(raw) {
  if (!raw?.success) return null;
  if (!('weeklyAttendance' in raw)) return raw;

  const totalEmployees = raw.totalEmployees ?? 0;
  return {
    success: true,
    totalEmployees,
    canSeeExpiryAlerts: raw.canSeeExpiryAlerts ?? false,
    expiryAlerts: raw.expiryAlerts ?? [],
    categories: (raw.categories || []).map(({ label, count }) => ({
      label,
      count,
      percentage: totalEmployees ? Math.round((count * 100) / totalEmployees) : 0,
    })),
    teams: (raw.teams || []).map(({ id, name, count, avatars, members, employeeCount }, index) => ({
      id,
      name,
      employeeCount: employeeCount ?? count ?? 0,
      members: members ?? avatars ?? [],
      rank: index + 1,
    })),
    liveSites: (raw.liveSites || []).map(({ activeCount, workingNow, ...site }) => ({
      ...site,
      workingNow: workingNow ?? activeCount ?? 0,
    })),
    employeeLocations: raw.employeeLocations || [],
    recentActivity: raw.recentActivity || [],
    paydayPulse: raw.paydayPulse || null,
    week: (raw.weeklyAttendance || []).map(({ date, present, total, percentage, latestAvatar }) => ({
      date,
      present,
      percentage: percentage !== undefined
        ? percentage
        : present && total
          ? Math.min(100, Math.round((present * 100) / total))
          : null,
      latestAvatar: latestAvatar ?? null,
    })),
  };
}

function SiteMiniMap({ latitude, longitude }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!elRef.current) return;
    const lat = latitude != null ? Number(latitude) : 1.3521;
    const lng = longitude != null ? Number(longitude) : 103.8198;

    if (!mapRef.current) {
      mapRef.current = L.map(elRef.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
      }).setView([lat, lng], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(mapRef.current);
    } else {
      mapRef.current.setView([lat, lng], 14);
    }

    const marker = L.circleMarker([lat, lng], {
      radius: 7,
      fillColor: '#007aff',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 1,
    }).addTo(mapRef.current);

    return () => {
      marker.remove();
    };
  }, [latitude, longitude]);

  useEffect(() => () => {
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
  }, []);

  return <div ref={elRef} style={{ width: '100%', height: '100%' }} />;
}

export default function HomePage() {
  const [overview, setOverview] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [readAt, setReadAt] = useState(Date.now());
  const readAtRef = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const [teamIndex, setTeamIndex] = useState(0);

  const load = () => {
    api.get('/api/v1/hrms/home/overview')
      .then((res) => {
        setOverview(normalizeOverview(res.data));
      })
      .catch(() => {
        setOverview(null);
      })
      .finally(() => {
        const ts = Date.now();
        readAtRef.current = ts;
        setLoaded(true);
        setReadAt(ts);
        setNow(ts);
      });
  };

  useEffect(() => {
    load();
    const id = setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      if (!document.hidden && ts - readAtRef.current >= 60000) {
        load();
      }
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const updatedText = useMemo(() => {
    const minutes = Math.floor((now - readAt) / 60000);
    return minutes < 1 ? 'Updated just now' : minutes < 60 ? `Updated ${minutes}m ago` : `Updated ${Math.floor(minutes / 60)}h ago`;
  }, [now, readAt]);

  const teams = overview?.teams ?? [];
  const team = teams.length ? teams[Math.min(teamIndex, teams.length - 1)] : null;
  const week = overview?.week ?? [];
  const weekHasData = week.some((d) => d.percentage !== null);

  const gauge = useMemo(() => {
    const cats = (overview?.categories ?? []).filter((c) => c.count > 0);
    const total = cats.reduce((sum, c) => sum + c.count, 0);
    if (total === 0) {
      return [{ label: 'none', color: '#e5e7eb', d: arcPath(180, 360) }];
    }
    const usable = 180 - GAUGE.gapDeg * (cats.length - 1);
    let from = 180;
    return cats.map((c) => {
      const sweep = (c.count / total) * usable;
      const arc = {
        label: c.label,
        color: CATEGORY_COLORS[c.label] ?? CATEGORY_COLORS.Other,
        d: arcPath(from, from + sweep),
      };
      from += sweep + GAUGE.gapDeg;
      return arc;
    });
  }, [overview]);

  return (
    <div className="xp-home-page">
      <div className="grid">
        {/* Expiry Alerts */}
        <section className="card expiryCard">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Expiry Alerts</h2>
              <p className="cardSub">Your Company’s Upcoming Expiration Documents</p>
            </div>
            <Link to="/dashboard/notifications?tab=alerts" className="arrowBtn" aria-label="View all expiry alerts" title="View all">
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="cardBody">
            {(overview?.expiryAlerts ?? []).length > 0 ? (
              <div className="expiryList">
                {overview.expiryAlerts.map((a) => {
                  const src = photo(a.avatar);
                  return (
                    <Link
                      key={`${a.employeeId}-${a.document}`}
                      to={a.link || `/dashboard/employees/${a.employeeId}`}
                      className={`expiryItem${a.daysLeft < 0 ? ' expired' : ''}`}
                    >
                      <span className="expiryAvatar">
                        <span className="avatar avatar48">
                          {src ? <img src={src} alt={a.employeeName} /> : <span>{initials(a.employeeName)}</span>}
                        </span>
                        <span className="expiryDays" title={a.daysLeft < 0 ? 'Days overdue' : 'Days remaining'}>
                          {a.daysLeft}
                        </span>
                      </span>
                      <span className="expiryText">
                        <span className="expiryTitle">{firstName(a.employeeName)}’s {a.document}</span>
                        <span className="expirySub">
                          {a.daysLeft < 0 ? 'Expired on' : 'Expires on'} {format(dayLabelDate(a.expiryDate), 'EEE, dd MMM')}
                        </span>
                      </span>
                      <ArrowUpRight size={16} className="expiryArrow" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="emptyNote">
                {!loaded
                  ? 'Loading…'
                  : overview?.canSeeExpiryAlerts
                    ? 'No documents have expired or expire in the next 90 days.'
                    : 'Only the company administrator can see the expiry alerts.'}
              </p>
            )}
          </div>
        </section>

        {/* Live Sites */}
        <section className="card liveCard">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Live Sites</h2>
              <p className="cardSub">Employees Working Actively</p>
            </div>
            <div className="headRight">
              <span className="updated">{updatedText}</span>
              <Link to="/dashboard/sites" className="arrowBtn" aria-label="View all live sites" title="View all">
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="cardBody">
            {(overview?.liveSites ?? []).length > 0 ? (
              <div className="siteRow">
                {overview.liveSites.slice(0, 3).map((s) => (
                  <div key={s.id} className="site">
                    <div className="siteMap">
                      <div className="siteMapCanvas">
                        <SiteMiniMap latitude={s.latitude} longitude={s.longitude} />
                      </div>
                      <div className="siteShade" />
                      <div className="siteCount">
                        <User size={18} />
                        <span className="siteNum">{s.workingNow < 10 ? `0${s.workingNow}` : s.workingNow}</span>
                        <span className="siteLabel">Working Currently</span>
                      </div>
                    </div>
                    <span className="siteName">{s.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="emptyNote">
                {!loaded
                  ? 'Loading…'
                  : 'No site is pinned yet. Add the office locations in Settings → Company → Locations.'}
              </p>
            )}
          </div>
        </section>

        {/* Teams */}
        <section className="card teamsCard statSurface">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Teams</h2>
              <p className="cardSub">Large Teams</p>
            </div>
            {team && <span className="rank">#{team.rank}</span>}
          </div>
          <div className="cardBody">
            {team ? (
              <>
                <div className="teamBody">
                  <button
                    type="button"
                    className="teamArrow"
                    aria-label="Previous team"
                    onClick={() => teams.length && setTeamIndex((i) => (i - 1 + teams.length) % teams.length)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <div className="teamCenter">
                    <span className="teamIcon"><Building2 size={34} /></span>
                    <span className="teamName">{team.name}</span>
                    <span className="teamCount">{team.employeeCount} {team.employeeCount === 1 ? 'Employee' : 'Employees'}</span>
                  </div>
                  <button
                    type="button"
                    className="teamArrow"
                    aria-label="Next team"
                    onClick={() => teams.length && setTeamIndex((i) => (i + 1) % teams.length)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
                <div className="teamMembers">
                  <span className="teamMembersLabel">Team<br />Members</span>
                  <div className="avatarStack">
                    {(team.members || []).map((m, idx) => {
                      const src = photo(m.avatar);
                      return (
                        <span key={idx} className="avatar avatar40">
                          {src ? <img src={src} alt={m.name} /> : <span>{initials(m.name)}</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <p className="emptyNote">{loaded ? 'No departments yet.' : 'Loading…'}</p>
            )}
          </div>
        </section>

        {/* Total Employees by category */}
        <section className="card employeesCard statSurface">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Total Employees</h2>
              <p className="cardSub">Employees By Category</p>
            </div>
          </div>
          <div className="cardBody">
            <div className="gaugeWrap">
              <svg viewBox="0 0 300 170" className="gauge" role="img" aria-label="Employees by category">
                {gauge.map((arc) => (
                  <path
                    key={arc.label}
                    d={arc.d}
                    fill={arc.color}
                  />
                ))}
              </svg>
              <div className="gaugeCenter">
                <span className="gaugeLabel">Total Employees</span>
                <span className="gaugeTotal">{overview?.totalEmployees ?? 0}</span>
              </div>
            </div>
            <div className="categoryTable">
              <div className="categoryRow categoryHead">
                <span>Category</span>
                <span>Count</span>
                <span>Percentage</span>
              </div>
              {(overview?.categories ?? []).map((c) => (
                <div key={c.label} className="categoryRow">
                  <span className="categoryName">
                    <i className="swatch" style={{ background: CATEGORY_COLORS[c.label] ?? CATEGORY_COLORS.Other }} />
                    {c.label}
                  </span>
                  <span>{c.count}</span>
                  <span>{c.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Project Staffing */}
        <section className="card staffingCard statSurface">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Project Staffing</h2>
              <p className="cardSub">Current staffing across live sites</p>
            </div>
          </div>
          <div className="cardBody">
            {(overview?.liveSites ?? []).length > 0 ? (
              <>
                <div className="staffingLegend">
                  <span><i /> On site</span>
                  <span>Up to 60 marks per site</span>
                </div>
                <ul className="staffingList">
                  {overview.liveSites.slice(0, 3).map((site) => {
                    const target = Number(site.assignedCount ?? 0);
                    const pct = target > 0 ? Math.min(100, Math.round((site.workingNow / target) * 100)) : (site.workingNow > 0 ? 100 : 0);
                    return (
                      <li key={site.id}>
                        <Link to={`/dashboard/attendance`} className="staffingSite">
                          <span>{site.name}</span>
                          <span>{site.workingNow} on site</span>
                        </Link>
                        <div style={{ height: 10, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden', margin: '6px 0' }} aria-hidden="true">
                          <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: '#007aff', transition: 'width 0.4s ease' }} />
                        </div>
                        <span className="staffingNote">
                          {target > 0 ? `${site.workingNow} / ${target} assigned (${pct}% staffed)` : 'No employees assigned to this site'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="emptyNote">{loaded ? 'No live staffing data is available.' : 'Loading…'}</p>
            )}
          </div>
        </section>

        {/* Payday Pulse */}
        <section className="card paydayCard statSurface">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Payday Pulse</h2>
              <p className="cardSub">
                {overview?.paydayPulse ? `Payroll readiness · ${overview.paydayPulse.period}` : 'Your payroll, at a glance'}
              </p>
            </div>
            <Link to="/dashboard/payroll" className="arrowBtn" aria-label="Open Payroll" title="Open Payroll">
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="cardBody">
            {overview?.paydayPulse ? (() => {
              const p = overview.paydayPulse;
              const statusLabel = p.runStatus === 'not_started'
                ? 'Payroll run not started'
                : `Run: ${p.runStatus.replaceAll('_', ' ')}`;
              return (
                <div className="paydaySummary">
                  <div className="paydayStatus">
                    <span className="paydayPercent">{p.readinessPercent}%</span>
                    <span style={{ textTransform: 'capitalize' }}>{statusLabel}</span>
                  </div>
                  <div style={{ height: 10, borderRadius: 999, background: '#f1f5f9', overflow: 'hidden', marginTop: 10 }}>
                    <div
                      style={{
                        width: `${p.readinessPercent}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: p.readinessPercent >= 100 ? '#16a34a' : '#007aff',
                        transition: 'width 0.4s ease',
                      }}
                    />
                  </div>
                  <div className="xp-muted" style={{ fontSize: 12, marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <span>CPF: <strong>{p.hasCpfRate ? 'Ready' : 'Missing'}</strong></span>
                    <span>Timesheets: <strong>{p.timesheetsLocked}/{p.timesheetsTotal} locked</strong></span>
                    <span>Paid: <strong>{p.payrollPaidCount}/{p.payrollItemsCount}</strong></span>
                  </div>
                </div>
              );
            })() : (
              <div className="paydaySummary">
                <div className="paydayStatus">
                  <span className="paydayPercent" aria-hidden="true">—</span>
                  <span>{loaded ? 'No payroll data yet' : 'Loading…'}</span>
                </div>
                <div className="paydayTrack" aria-hidden="true" />
              </div>
            )}
          </div>
        </section>

        {/* Daily Attendance Overview */}
        <section className="card attendanceCard statSurface">
          <div className="cardHead">
            <div>
              <h2 className="cardTitle">Daily Attendance Overview</h2>
              <p className="cardSub">Attendance overview of entire company</p>
            </div>
            {week.length > 0 && (
              <span className="monthLabel">{format(dayLabelDate(week[0].date), 'MMMM, yyyy')}</span>
            )}
          </div>
          <div className="cardBody">
            <div className="weekRow">
              {week.map((d) => {
                const badgeSrc = photo(d.latestAvatar);
                return (
                  <div key={d.date} className="day">
                    <span className="dayLabel">{format(dayLabelDate(d.date), 'EEE, d')}</span>
                    <div
                      className={`ring${d.percentage === null ? ' empty' : ''}`}
                      title={d.percentage === null ? 'No attendance recorded' : `${d.present} present`}
                    >
                      <svg viewBox="0 0 40 40" className="ringSvg">
                        <circle cx="20" cy="20" r="15.9155" className="ringTrack" pathLength="100" />
                        {d.percentage !== null && (
                          <circle
                            cx="20"
                            cy="20"
                            r="15.9155"
                            className="ringValue"
                            pathLength="100"
                            strokeDasharray="100"
                            strokeDashoffset={ringOffset(d.percentage)}
                          />
                        )}
                      </svg>
                      {d.percentage !== null ? (
                        <span className="ringText">{d.percentage}</span>
                      ) : (
                        <span className="ringDash" />
                      )}
                      {badgeSrc && <img src={badgeSrc} alt="" className="ringBadge" />}
                    </div>
                  </div>
                );
              })}
            </div>
            {loaded && !weekHasData && (
              <p className="emptyNote small">No attendance has been recorded this week.</p>
            )}
          </div>
        </section>
      </div>

      {/* Restored Employee Site Allocation & Recent Activity */}
      <div className="xp-grid-3" style={{ marginTop: 18 }}>
        <div className="xp-card" style={{ gridColumn: 'span 2', padding: 20 }}>
          <div className="xp-row-between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>Employee Site Allocation</h3>
              <p className="xp-muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                See which site each employee is assigned to and their live check-in status today.
              </p>
            </div>
            <div className="xp-row" style={{ gap: 12, fontSize: 13 }}>
              <Link to="/dashboard/employees" className="xp-auth-link">Assign in Employees</Link>
              <Link to="/dashboard/attendance" className="xp-auth-link">Attendance</Link>
            </div>
          </div>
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
                {(overview?.employeeLocations || []).map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div className="xp-row" style={{ gap: 10 }}>
                        <Avatar name={emp.name} src={emp.avatar} size={30} />
                        <div>
                          <strong style={{ display: 'block', color: '#0f172a', fontSize: 13.5 }}>{emp.name}</strong>
                          <span className="xp-muted" style={{ fontSize: 11.5 }}>{emp.id}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{emp.department || 'Unassigned'}</div>
                      <div className="xp-muted" style={{ fontSize: 12 }}>{emp.role || ''}</div>
                    </td>
                    <td>
                      {(emp.assignedSites || []).length > 0 ? (
                        <div className="xp-row" style={{ gap: 6, flexWrap: 'wrap' }}>
                          {emp.assignedSites.map((s) => (
                            <Badge key={s.id} tone="primary">
                              <MapPin size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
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
                {(!overview?.employeeLocations || overview.employeeLocations.length === 0) && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>
                      No employees found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xp-card" style={{ padding: 20 }}>
          <div style={{ marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Recent Activity</h3>
            <p className="xp-muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
              Latest check-ins &amp; onboarding
            </p>
          </div>
          <div className="xp-stack" style={{ gap: 12 }}>
            {(overview?.recentActivity || []).map((a, idx) => (
              <div key={idx} className="xp-row" style={{ alignItems: 'flex-start', gap: 10 }}>
                <Avatar name={a.title} size={30} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{a.title}</div>
                  <div className="xp-muted" style={{ fontSize: 12 }}>{a.subtitle}</div>
                </div>
              </div>
            ))}
            {(!overview?.recentActivity || overview.recentActivity.length === 0) && (
              <span className="xp-muted" style={{ fontSize: 13 }}>No recent activity yet.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
