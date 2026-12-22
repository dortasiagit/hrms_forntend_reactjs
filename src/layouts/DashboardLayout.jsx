import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  Building2,
  MapPin,
  Clock,
  FolderKanban,
  CheckSquare,
  BarChart3,
  HardDrive,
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.get('/api/v1/hrms/notifications').then((r) => {
      if (r.data?.unreadCount != null) setUnread(r.data.unreadCount);
    }).catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="xp-dash-shell">
      <aside className={`xp-sidebar ${sidebarOpen ? 'xp-sidebar--open' : ''}`}>
        <div className="xp-row-between">
          <div className="xp-sidebar-brand">
            <img src={user?.companyLogoUrl || '/xentra-people-logo/xentra-bluelogo.svg'} alt="Xentra" style={{ borderRadius: 8 }} />
            <span>{user?.companyName || 'Xentra People'}</span>
          </div>
          {sidebarOpen && (
            <button type="button" className="xp-icon-btn" onClick={() => setSidebarOpen(false)}>
              <X size={18} />
            </button>
          )}
        </div>

        <nav style={{ overflowY: 'auto', flex: 1 }}>
          {NAV_GROUPS.map((g) => (
            <div key={g.label} className="xp-nav-group">
              <div className="xp-nav-label">{g.label}</div>
              {g.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `xp-nav-item ${isActive ? 'xp-nav-item--active' : ''}`}
                >
                  <item.icon size={18} />
                  <span style={{ flex: 1 }}>{item.label}</span>
                  {item.label === 'Notifications' && unread > 0 && (
                    <span className="xp-badge xp-badge--primary">{unread}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="xp-sidebar-foot">
          <div className="xp-user-chip" onClick={() => navigate('/dashboard/settings/account/personal')}>
            <Avatar name={user?.fullName || user?.email} src={user?.avatarUrl} size={34} />
            <div className="xp-user-meta">
              <strong>{user?.fullName || 'User'}</strong>
              <span>{user?.email}</span>
            </div>
          </div>
          <button
            type="button"
            className="xp-nav-item"
            style={{ width: '100%', border: 'none', background: 'transparent', cursor: 'pointer', marginTop: 4, color: '#dc2626' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="xp-dash-main">
        <header className="xp-topbar">
          <div className="xp-row">
            <button type="button" className="xp-icon-btn" onClick={() => setSidebarOpen((v) => !v)} aria-label="Menu">
              <Menu size={20} />
            </button>
            <strong style={{ fontSize: 15, color: '#0f172a' }}>{user?.companyName || 'Xentra People'}</strong>
          </div>
          <div className="xp-row">
            <button type="button" className="xp-icon-btn" onClick={() => navigate('/dashboard/notifications')} title="Notifications">
              <Bell size={18} />
            </button>
            <button type="button" className="xp-icon-btn" onClick={() => navigate('/dashboard/settings')} title="Settings">
              <Settings size={18} />
            </button>
          </div>
        </header>

        <main className="xp-page-body">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
