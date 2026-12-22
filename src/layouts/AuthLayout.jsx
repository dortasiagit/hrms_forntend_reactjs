import React from 'react';
import { Outlet } from 'react-router-dom';
import { ShieldCheck, Users, MapPin, Building2 } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="xp-auth-shell">
      <aside className="xp-auth-brand">
        <div className="xp-auth-brand-logo">
          <img src="/xentra-people-logo/xentra-whitelogo.svg" alt="Xentra People" onError={(e) => { e.currentTarget.src = '/xentra-people-logo/xentra-bluelogo.svg'; }} />
          <span>Xentra People</span>
        </div>

        <div className="xp-auth-hero">
          <h1>Modern People Management for Growing Teams</h1>
          <p>
            Manage employees, departments, geofenced attendance, documents, and enterprise-grade
            security from one unified workspace.
          </p>
          <div className="xp-auth-features">
            <div className="xp-auth-feat xp-row">
              <Users size={18} />
              <span>Employee Lifecycle</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <Building2 size={18} />
              <span>Departments & Files</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <MapPin size={18} />
              <span>Live Site Attendance</span>
            </div>
            <div className="xp-auth-feat xp-row">
              <ShieldCheck size={18} />
              <span>Passkeys & 2FA</span>
            </div>
          </div>
        </div>

        <p style={{ fontSize: 12.5, opacity: 0.78, margin: 0 }}>
          © {new Date().getFullYear()} Xentra People HRMS · Built with React + Node.js/Express
        </p>
      </aside>

      <main className="xp-auth-panel">
        <Outlet />
      </main>
    </div>
  );
}
