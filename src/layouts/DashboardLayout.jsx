import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Building2, CreditCard, Flag, HelpCircle, LogOut, MessageSquare,
  Settings, ShieldCheck, User,
} from 'lucide-react';
import { api } from '../api/client.js';
import { Avatar, Modal } from '../components/ui/UIKit.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/dashboard-sidebar.scss';
import '../styles/dashboard-header.scss';

const ASSET_PATH = '/xentra-people-logo';
const NAV_ITEMS = [
  { path: 'home', label: 'Dashboard', icon: 'Home03Icon' },
  { path: 'employees', label: 'People', icon: 'Contact01Icon' },
  { path: 'departments', label: 'Department', icon: 'Building03Icon' },
  { path: 'attendance', label: 'Attendance', icon: 'Clock01Icon' },
];

const WORKSPACE_LINKS = [
  { path: 'settings/company/profile', label: 'Company Profile', icon: Building2 },
  { path: 'notifications', label: 'Notifications', icon: Bell },
  { path: 'settings', label: 'Settings', icon: Settings },
  { path: 'report', label: 'Help Center', icon: HelpCircle },
  { path: 'report', label: 'Report Issue', icon: Flag },
  { path: 'report', label: 'Send Feedback', icon: MessageSquare },
];

const ADDITIONAL_LINKS = [
  { path: 'timesheet', label: 'Timesheets' },
  { path: 'payroll', label: 'Payroll' },
  { path: 'analytics', label: 'Analytics' },
  { path: 'leave', label: 'Leave' },
  { path: 'statutory-rates', label: 'Statutory Rates' },
  { path: 'approvals', label: 'Approvals' },
  { path: 'supervisors', label: 'Supervisors' },
  { path: 'claims', label: 'Claims' },
  { path: 'settings/account/personal', label: 'My Profile', icon: User },
  { path: 'settings/security/2fa', label: '2FA & Passkeys', icon: ShieldCheck },
];

function dashboardPath(path) {
  return path === 'home' ? '/dashboard' : `/dashboard/${path}`;
}

function matchesPath(pathname, path) {
  const url = dashboardPath(path);
  return pathname === url || (path !== 'home' && pathname.startsWith(`${url}/`));
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('xentra_sidebar_pinned') === 'false';
    } catch {
      return false;
    }
  });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [company, setCompany] = useState(null);
  const [unread, setUnread] = useState(0);
  const profileRef = useRef(null);
  const companyButtonRef = useRef(null);

  const companyName = company?.name || user?.companyName || 'Xentra People';
  const companyLogo = company?.logo_url || user?.companyLogoUrl || '/default-profile/default-company-profile.svg';

  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/v1/hrms/settings/company', { signal: controller.signal })
      .then(({ data }) => setCompany(data?.company || null))
      .catch(() => {});
    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    const fetchUnread = () => {
      api.get('/api/v1/hrms/notifications').then(({ data }) => {
        if (data?.unreadCount != null) setUnread(data.unreadCount);
      }).catch(() => {});
    };
    fetchUnread();
    window.addEventListener('xp:notifications-changed', fetchUnread);
    return () => window.removeEventListener('xp:notifications-changed', fetchUnread);
  }, [location.pathname]);

  useEffect(() => {
    setProfileMenuOpen(false);
    if (matchesPath(location.pathname, 'settings')) setCollapsed(true);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        companyButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileMenuOpen]);

  function toggleSidebar() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem('xentra_sidebar_pinned', String(collapsed));
    } catch {}
  }

  function openSubscription() {
    setProfileMenuOpen(false);
    setSubscriptionOpen(true);
  }

  async function handleLogout() {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login');
  }

  function workspaceLink({ path, label, icon: Icon }) {
    return (
      <Link key={label} to={dashboardPath(path)} className="dropdownItem"
        onClick={() => setProfileMenuOpen(false)}>
        {Icon && <Icon size={16} className="dropdownIcon" aria-hidden="true" />}
        <span>{label}</span>
      </Link>
    );
  }

  const currentNav = [...NAV_ITEMS, { path: 'report', label: 'Help & Support' }, ...ADDITIONAL_LINKS, ...WORKSPACE_LINKS]
    .filter((item) => matchesPath(location.pathname, item.path))
    .sort((first, second) => second.path.length - first.path.length)[0];
  const isHome = matchesPath(location.pathname, 'home');
  const isPeople = matchesPath(location.pathname, 'employees');
  const isCompactHeader = isHome || isPeople || matchesPath(location.pathname, 'departments');
  const PageTitle = isHome ? 'h1' : 'div';
  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
    || user?.fullName || user?.email?.split('@')[0] || 'there';
  const pageSubtitle = isHome ? 'Workforce and attendance overview' : isPeople ? 'View and manage your employees' : '';

  return (
    <div className="xp-dash-shell">
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} aria-label="Main navigation">
        <div className="header">
          <Link to="/dashboard" className="mobileLogoLink" aria-label="Xentra People Home">
            <img className="brandIconOnly" src={`${ASSET_PATH}/xentra-bluelogo.svg`} alt="" />
          </Link>
          {collapsed ? (
            <button type="button" className="collapsedLogoBtn" onClick={toggleSidebar}
              aria-label="Expand sidebar" title="Expand sidebar">
              <span className="logoSwapContainer">
                <img className="brandIconOnly" src={`${ASSET_PATH}/xentra-bluelogo.svg`} alt="" />
                <span className="expandHoverIcon" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <>
              <Link to="/dashboard" className="logoLink" aria-label="Xentra People Home">
                <img className="brandLogoFull" src={`${ASSET_PATH}/xentra-sidebar-logo.svg`} alt="" />
              </Link>
              <button type="button" className="iconButton" onClick={toggleSidebar}
                aria-label="Collapse sidebar" title="Collapse sidebar">
                <span className="collapseIcon" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {!collapsed && <div className="sectionLabel">Categories</div>}
        <nav className="menuSection" aria-label="Categories">
          <div className="navGroup">
            {NAV_ITEMS.map(({ path, label, icon }) => (
              <NavLink key={path} to={dashboardPath(path)} end={path === 'home'} title={label} aria-label={label}
                className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}>
                <span className="navIcon" aria-hidden="true"
                  style={{ '--nav-icon': `url(${ASSET_PATH}/${icon}.svg)` }} />
                <span className="navLabel">{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="bottomSection">
          <div className="navGroup">
            <button type="button" className={`navLink subscriptionRow${subscriptionOpen ? ' active' : ''}`} onClick={openSubscription}
              title="Subscription (PRO)" aria-label="Open subscription">
              <span className="navIcon" aria-hidden="true"
                style={{ '--nav-icon': `url(${ASSET_PATH}/StarIcon.svg)` }} />
              <span className="navLabel">Subscription</span>
              <span className="proBadge">PRO</span>
            </button>

            <NavLink to="/dashboard/report" title="Help & Support" aria-label="Help & Support"
              className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}>
              <span className="navIcon" aria-hidden="true"
                style={{ '--nav-icon': `url(${ASSET_PATH}/CustomerService01Icon.svg)` }} />
              <span className="navLabel">Help &amp; Support</span>
            </NavLink>
          </div>

          <div className="companyCardWrapper" ref={profileRef}>
            <button type="button" className={`companyCard${profileMenuOpen ? ' companyCardActive' : ''}`}
              ref={companyButtonRef} onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              aria-expanded={profileMenuOpen} aria-controls={profileMenuOpen ? 'workspace-menu' : undefined}
              aria-label="Toggle workspace menu" title={companyName}>
              <span className="companyLogoBox">
                <img className="companyLogoImg" src={companyLogo} alt="" />
              </span>
              <span className="companyInfo">
                <span className="companyName">{companyName}</span>
                {company?.sector && <span className="companySector">{company.sector}</span>}
              </span>
            </button>
            {profileMenuOpen && (
              <div id="workspace-menu" className={`dropdownMenu${collapsed ? ' dropdownMenuCollapsed' : ''}`}>
                <div className="dropdownHeader">
                  <span className="dropdownUserName">{user?.fullName || 'User'}</span>
                  <span className="dropdownUserEmail">{user?.email}</span>
                </div>
                <div className="dropdownDivider" />
                {workspaceLink(WORKSPACE_LINKS[0])}
                <button type="button" className="dropdownItem" onClick={openSubscription}>
                  <CreditCard size={16} className="dropdownIcon" aria-hidden="true" />
                  Subscription
                </button>
                {WORKSPACE_LINKS.slice(1).map(workspaceLink)}
                <div className="dropdownDivider" />
                {ADDITIONAL_LINKS.map(workspaceLink)}
                <div className="dropdownDivider" />
                <button type="button" className="dropdownItem logoutItem" onClick={handleLogout}>
                  <LogOut size={16} className="dropdownIcon" aria-hidden="true" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <Modal open={subscriptionOpen} onClose={() => setSubscriptionOpen(false)} title="Subscription">
        <p>Contact your workspace administrator for subscription details.</p>
      </Modal>

      <main className="xp-dash-main">
        <div className="xp-page-body">
          <header className={`xp-dashboard-header${isCompactHeader ? ' xp-dashboard-header--organization' : ''}`}>
            <div>
              <PageTitle className="pageTitle">{isHome ? 'Dashboard' : currentNav?.label || 'Dashboard'}</PageTitle>
              {pageSubtitle && <p className="pageSubtitle">{pageSubtitle}</p>}
            </div>
            <div className="userChip">
              <div className="userChipAvatarRing" aria-hidden="true">
                <div className="userChipAvatar">
                  <Avatar name={displayName} src={user?.avatarUrl} size={46} color="#e5e7eb" />
                </div>
              </div>
              <div className="userChipText">
                <span className="userChipName" title={displayName}>{displayName}</span>
                <span className="userChipRole">{user?.designation || 'Team Member'}</span>
              </div>
              <Link to="/dashboard/notifications" className="bellBtn" title="Notifications"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}>
                <img className="bellIcon" src={`${ASSET_PATH}/Notification01Icon.svg`} alt="" />
                {unread > 0 && <span className="bellDot" aria-hidden="true" />}
              </Link>
            </div>
          </header>
          <div key={location.pathname} className="xp-page-enter">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
