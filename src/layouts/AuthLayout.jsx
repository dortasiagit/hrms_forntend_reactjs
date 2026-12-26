import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  Award,
  HeartHandshake,
  MapPin,
  Phone,
  CheckCircle2,
  Clock,
  Wallet,
} from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="xp-auth-shell">
      <aside className="xp-auth-brand">
        <div className="xp-auth-brand-bg" aria-hidden="true" />

        <div className="xp-auth-brand-top">
          <div className="xp-auth-brand-logo">
            <div className="xp-auth-logo-mark">
              <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra People" />
            </div>
            <span>Xentra People</span>
          </div>
          <span className="xp-auth-region-pill">Singapore HRMS</span>
        </div>

        <div className="xp-auth-hero">
          <div className="xp-auth-eyebrow">
            <ShieldCheck size={14} /> People-First HR Platform
          </div>
          <h1>Empowering People. Building Stronger Teams.</h1>
          <p>
            A unified workspace built on safety, accountability, teamwork, and continuous growth —
            helping organisations across Singapore care for their people with clarity and trust.
          </p>

          {/* Elevated HRMS preview card */}
          <div className="xp-auth-preview">
            <div className="xp-auth-preview-head">
              <div className="xp-auth-preview-title">
                <span className="xp-auth-live-dot" />
                Workforce Snapshot
              </div>
              <span className="xp-auth-preview-tag">Live</span>
            </div>
            <div className="xp-auth-preview-stats">
              <div className="xp-auth-stat">
                <div className="xp-auth-stat-icon"><Clock size={15} /></div>
                <div>
                  <strong>Attendance</strong>
                  <span>GPS &amp; Manual Sync</span>
                </div>
              </div>
              <div className="xp-auth-stat">
                <div className="xp-auth-stat-icon"><Wallet size={15} /></div>
                <div>
                  <strong>Payroll Ready</strong>
                  <span>CPF · SDL · MOM</span>
                </div>
              </div>
              <div className="xp-auth-stat">
                <div className="xp-auth-stat-icon"><CheckCircle2 size={15} /></div>
                <div>
                  <strong>Approvals</strong>
                  <span>Audited Workflows</span>
                </div>
              </div>
            </div>
          </div>

          <div className="xp-auth-features">
            <div className="xp-auth-feat xp-row">
              <Users size={16} />
              <span>People-First Culture</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <ShieldCheck size={16} />
              <span>Safety &amp; Compliance</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <Award size={16} />
              <span>Quality &amp; Excellence</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <HeartHandshake size={16} />
              <span>Trust &amp; Teamwork</span>
            </div>
          </div>
        </div>

        <div className="xp-auth-brand-foot">
          <div className="xp-row" style={{ gap: 6 }}>
            <MapPin size={13} />
            <span>18 Kaki Bukit Road 3, #03-09 Entrepreneur Business Centre, Singapore 415978</span>
          </div>
          <div className="xp-row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span className="xp-row" style={{ gap: 5 }}>
              <Phone size={13} /> +65 9341 2340
            </span>
            <span>·</span>
            <span>© {new Date().getFullYear()} Xentra People. All rights reserved.</span>
          </div>
        </div>
      </aside>

      <main className="xp-auth-panel">
        <div className="xp-auth-mobile-brand">
          <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra People" />
          <span>Xentra People</span>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
