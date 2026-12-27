import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  Users,
  Building2,
  MapPin,
  Clock,
  BarChart3,
  Bell,
  LifeBuoy,
  Settings,
  LogOut,
  Menu,
  X,
  CalendarOff,
  Wallet,
  ClipboardCheck,
  UserCheck,
  Receipt,
  Scale,
  ChevronsLeft,
  MoreHorizontal,
  User,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar } from '../components/ui/UIKit.jsx';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Home', icon: Home, end: true },
      { to: '/dashboard/employees', label: 'Employees', icon: Users },
      { to: '/dashboard/departments', label: 'Departments', icon: Building2 },
      { to: '/dashboard/attendance', label: 'Attendance', icon: MapPin },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/dashboard/timesheet', label: 'Timesheets', icon: Clock },
      { to: '/dashboard/leave', label: 'Leave', icon: CalendarOff },
      { to: '/dashboard/payroll', label: 'Payroll', icon: Wallet },
      { to: '/dashboard/statutory-rates', label: 'Statutory Rates', icon: Scale },
      { to: '/dashboard/approvals', label: 'Approvals', icon: ClipboardCheck },
      { to: '/dashboard/supervisors', label: 'Supervisors', icon: UserCheck },
      { to: '/dashboard/claims', label: 'Claims', icon: Receipt },
      { to: '/dashboard/analytics', label: 'Intelligence', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
      { to: '/dashboard/report', label: 'Report Issue', icon: LifeBuoy },
      { to: '/dashboard/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile drawer
  const [pinned, setPinned] = useState(() => {
    try {
      const saved = localStorage.getItem('xentra_sidebar_pinned');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [hovered, setHovered] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const profileRef = useRef(null);

  const isExpanded = pinned || hovered || sidebarOpen;

  useEffect(() => {
    const fetchUnread = () => {
      api.get('/api/v1/hrms/notifications').then((r) => {
        if (r.data?.unreadCount != null) setUnread(r.data.unreadCount);
      }).catch(() => {});
    };
    fetchUnread();
    window.addEventListener('xp:notifications-changed', fetchUnread);
    return () => window.removeEventListener('xp:notifications-changed', fetchUnread);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('xentra_sidebar_pinned', String(next));
      } catch {}
      if (!next) setHovered(false);
      return next;
    });
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const currentNav = NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  return (
    <div className={`xp-dash-shell ${pinned ? 'xp-dash-shell--pinned' : 'xp-dash-shell--mini'}`}>
      {sidebarOpen && (
        <div className="xp-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      <aside
        className={`xp-smarthr-sidebar ${pinned ? 'is-pinned' : 'is-mini'} ${hovered ? 'is-hovered' : ''} ${sidebarOpen ? 'is-mobile-open' : ''}`}
        onMouseEnter={() => { if (!pinned) setHovered(true); }}
        onMouseLeave={() => { if (!pinned) { setHovered(false); setProfileMenuOpen(false); } }}
        aria-label="Primary Navigation"
      >
        {/* Header: Brand logo + collapse/pin toggle */}
        <div className="xp-sh-head">
          <button
            type="button"
            className="xp-sh-brand"
            onClick={() => navigate('/dashboard')}
            title={user?.companyName || 'Xentra People'}
          >
            <span className="xp-sh-logo-ring">
              <img
                src={user?.companyLogoUrl || '/xentra-people-logo/xentra-bluelogo.svg'}
                alt="Xentra People"
              />
            </span>
            <span className="xp-sh-brand-text">{user?.companyName || 'Xentra People'}</span>
          </button>

          {sidebarOpen ? (
            <button
              type="button"
              className="xp-sh-toggle"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <X size={15} />
            </button>
          ) : (
            <button
              type="button"
              className={`xp-sh-toggle ${!pinned ? 'is-rotated' : ''}`}
              onClick={togglePin}
              title={pinned ? 'Collapse sidebar' : 'Keep sidebar open'}
              aria-label={pinned ? 'Collapse sidebar' : 'Keep sidebar open'}
            >
              <ChevronsLeft size={15} />
            </button>
          )}
        </div>

        {/* Scrollable navigation groups */}
        <nav className="xp-sh-nav">
          {NAV_GROUPS.map((g) => (
            <div key={g.label} className="xp-sh-group">
              <div className="xp-sh-title">
                <span>{g.label}</span>
              </div>
              {g.items.map((item) => {
                const badgeCount = item.label === 'Notifications' ? unread : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={!isExpanded ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => `xp-sh-item ${isActive ? 'is-active' : ''}`}
                  >
                    <span className="xp-sh-icon-circle">
                      <item.icon size={17} />
                      {badgeCount > 0 && <span className="xp-sh-dot-badge" aria-hidden="true" />}
                    </span>
                    <span className="xp-sh-label">{item.label}</span>
                    {badgeCount > 0 && <span className="xp-sh-pill-badge">{badgeCount}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer: Floating pill profile button + popover */}
        <div className="xp-sh-footer" ref={profileRef}>
          {profileMenuOpen && (
            <div className="xp-sh-popover" role="menu">
              <div className="xp-sh-popover-head">
                <strong>{user?.fullName || 'User'}</strong>
                <span>{user?.email}</span>
              </div>
              <button
                type="button"
                className="xp-sh-popover-item"
                onClick={() => { setProfileMenuOpen(false); setSidebarOpen(false); navigate('/dashboard/settings/account/personal'); }}
              >
                <User size={15} />
                <span>My Profile</span>
              </button>
              <button
                type="button"
                className="xp-sh-popover-item"
                onClick={() => { setProfileMenuOpen(false); setSidebarOpen(false); navigate('/dashboard/settings/security/2fa'); }}
              >
                <ShieldCheck size={15} />
                <span>2FA &amp; Passkeys</span>
              </button>
              <button
                type="button"
                className="xp-sh-popover-item"
                onClick={() => { setProfileMenuOpen(false); setSidebarOpen(false); navigate('/dashboard/settings'); }}
              >
                <Settings size={15} />
                <span>Account Settings</span>
              </button>
              <div className="xp-sh-popover-sep" />
              <button
                type="button"
                className="xp-sh-popover-item is-danger"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                <span>Sign out</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className={`xp-sh-profile-btn ${profileMenuOpen ? 'is-open' : ''}`}
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-expanded={profileMenuOpen}
            title={!isExpanded ? `${user?.fullName || 'User'}` : undefined}
          >
            <span className="xp-sh-avatar-wrap">
              <Avatar name={user?.fullName || user?.email} src={user?.avatarUrl} size={36} />
              <span className="xp-sh-online-dot" aria-hidden="true" />
            </span>
            <span className="xp-sh-profile-meta">
              <strong>{user?.fullName || 'User'}</strong>
              <span>{user?.isAdmin ? 'Administrator' : 'Employee'}</span>
            </span>
            <MoreHorizontal size={16} className="xp-sh-profile-more" />
          </button>
        </div>
      </aside>

      <div className="xp-dash-main">
        <header className="xp-topbar">
          <div className="xp-row" style={{ gap: 12 }}>
            <button
              type="button"
              className="xp-icon-btn xp-mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <Menu size={19} />
            </button>
            <div className="xp-topbar-crumb">
              <span>{user?.companyName || 'Xentra People'}</span>
              <span style={{ color: '#cbd5e1' }}>/</span>
              <strong>{currentNav?.label || 'Dashboard'}</strong>
            </div>
          </div>
          <div className="xp-row" style={{ gap: 8 }}>
            <button
              type="button"
              className="xp-sh-glass-circle"
              onClick={() => navigate('/dashboard/notifications')}
              title="Notifications"
            >
              <Bell size={17} />
              {unread > 0 && <span className="xp-notif-dot" />}
            </button>
            <button
              type="button"
              className="xp-sh-glass-circle"
              onClick={() => navigate('/dashboard/settings')}
              title="Settings"
            >
              <Settings size={17} />
            </button>
            <button
              type="button"
              className="xp-sh-glass-circle xp-sh-glass-circle--danger"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <main className="xp-page-body">
          <div key={location.pathname} className="xp-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
