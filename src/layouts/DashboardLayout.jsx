import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Building2, Check, CreditCard, Flag, HelpCircle, LogOut, MessageSquare,
  Plus, Settings, ShieldCheck, User,
} from 'lucide-react';
import { api } from '../api/client.js';
import { Avatar, Button, Input, Modal } from '../components/ui/UIKit.jsx';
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
  const { user, logout, applyAuthResult, showToast } = useAuth();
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
  const [myCompanies, setMyCompanies] = useState([]);
  const [switchingCompanyId, setSwitchingCompanyId] = useState('');
  const [addCompanyOpen, setAddCompanyOpen] = useState(false);
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [newCompany, setNewCompany] = useState({ name: '', legalName: '', sector: 'Technology', mobile: '' });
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
    api.get('/api/v1/auth/resource/my-companies', { signal: controller.signal })
      .then(({ data }) => {
        if (data?.success && Array.isArray(data.companies)) setMyCompanies(data.companies);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user?.companyId]);

  async function handleSwitchCompany(targetId) {
    if (!targetId || String(targetId) === String(user?.companyId) || switchingCompanyId) return;
    setSwitchingCompanyId(targetId);
    try {
      const { data } = await api.post('/api/v1/auth/resource/switch-company', { companyId: targetId });
      if (!data?.success) {
        showToast(data?.message || 'Could not switch company.', 'error');
        return;
      }
      applyAuthResult({ ...data, mfaVerified: true });
      if (Array.isArray(data.companies)) setMyCompanies(data.companies);
      setProfileMenuOpen(false);
      showToast(`Switched to ${data.user?.companyName || 'company'}.`, 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not switch company.', 'error');
    } finally {
      setSwitchingCompanyId('');
    }
  }

  async function handleCreateCompany(event) {
    event.preventDefault();
    if (!newCompany.name.trim() || creatingCompany) return;
    setCreatingCompany(true);
    try {
      const { data } = await api.post('/api/v1/hrms/settings/companies', newCompany);
      if (!data?.success) {
        showToast(data?.message || 'Could not create company.', 'error');
        return;
      }
      applyAuthResult({ ...data, mfaVerified: true });
      if (Array.isArray(data.companies)) setMyCompanies(data.companies);
      setAddCompanyOpen(false);
      setProfileMenuOpen(false);
      setNewCompany({ name: '', legalName: '', sector: 'Technology', mobile: '' });
      showToast(`Created & switched to ${data.company?.name}.`, 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not create company.', 'error');
    } finally {
      setCreatingCompany(false);
    }
  }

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
                {(myCompanies.length > 1 || user?.isSuperAdmin) && (
                  <>
                    <div className="dropdownDivider" />
                    <div style={{ padding: '4px 12px 2px', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#8e8e93' }}>
                      Companies
                    </div>
                    {myCompanies.map((c) => {
                      const active = String(c.id) === String(user?.companyId);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className="dropdownItem"
                          disabled={Boolean(switchingCompanyId)}
                          onClick={() => handleSwitchCompany(c.id)}
                          style={{ justifyContent: 'space-between' }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <Building2 size={15} className="dropdownIcon" aria-hidden="true" />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                          </span>
                          {active && <Check size={14} style={{ color: '#007aff', flexShrink: 0 }} aria-hidden="true" />}
                        </button>
                      );
                    })}
                    {user?.isSuperAdmin && (
                      <button
                        type="button"
                        className="dropdownItem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setAddCompanyOpen(true);
                        }}
                        style={{ color: '#007aff', fontWeight: 600 }}
                      >
                        <Plus size={15} className="dropdownIcon" style={{ color: '#007aff' }} aria-hidden="true" />
                        Add Company
                      </button>
                    )}
                  </>
                )}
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

      <Modal open={addCompanyOpen} onClose={() => setAddCompanyOpen(false)} title="Add New Company">
        <form onSubmit={handleCreateCompany} className="xp-stack" style={{ gap: 14 }}>
          <p className="xp-muted" style={{ margin: 0, fontSize: 13 }}>
            Create a separate legal entity with its own employees, working sites, attendance, and payroll.
          </p>
          <Input
            id="nc-name"
            label="Company Name"
            placeholder="e.g. RNS Engineering Pte. Ltd."
            value={newCompany.name}
            onChange={(e) => setNewCompany((c) => ({ ...c, name: e.target.value }))}
            required
          />
          <Input
            id="nc-legal"
            label="Legal Entity Name"
            placeholder="Optional (defaults to Company Name)"
            value={newCompany.legalName}
            onChange={(e) => setNewCompany((c) => ({ ...c, legalName: e.target.value }))}
          />
          <div className="xp-grid-2">
            <Input
              id="nc-sector"
              label="Sector / Industry"
              placeholder="e.g. Construction"
              value={newCompany.sector}
              onChange={(e) => setNewCompany((c) => ({ ...c, sector: e.target.value }))}
            />
            <Input
              id="nc-mobile"
              label="Phone (Optional)"
              placeholder="+65 6123 4567"
              value={newCompany.mobile}
              onChange={(e) => setNewCompany((c) => ({ ...c, mobile: e.target.value }))}
            />
          </div>
          <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <Button variant="secondary" onClick={() => setAddCompanyOpen(false)} disabled={creatingCompany}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingCompany}>
              Create &amp; Switch
            </Button>
          </div>
        </form>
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
          <div key={`${user?.companyId || 'default'}-${location.pathname}`} className="xp-page-enter">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
