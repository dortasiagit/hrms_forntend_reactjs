import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createPath, Link, useLocation, useNavigate } from 'react-router-dom';
import lottie from 'lottie-web';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  CornerDownLeft,
  KeyRound,
  Mail,
  MapPin,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { AvatarRing } from '../../components/ui/AvatarRing.jsx';
import { Badge, Button, Input, Modal, Select, SingaporePhoneInput } from '../../components/ui/UIKit.jsx';
import '../../styles/employees-page.scss';

const SORT_OPTIONS = [
  { id: 'name-asc', label: 'Name (A → Z)' },
  { id: 'name-desc', label: 'Name (Z → A)' },
  { id: 'email-asc', label: 'Email (A → Z)' },
  { id: 'email-desc', label: 'Email (Z → A)' },
  { id: 'date-desc', label: 'Recent Joined' },
  { id: 'date-asc', label: 'Oldest Joined' },
];

const STATUS_OPTIONS = [
  { id: 'all', label: 'All Statuses' },
  { id: 'Active', label: 'Active' },
  { id: 'Probation', label: 'Probation' },
  { id: 'On Leave', label: 'On Leave' },
  { id: 'Terminated', label: 'Terminated' },
  { id: 'Blocked', label: 'Blocked' },
];
const CREATE_ROLE = 'create-department-role';

function DownwardSelect({ id, label, value, onChange, options = [] }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e) => {
      if (menuRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const selectedOption = options.find((opt) => (typeof opt === 'string' ? opt : opt.value) === value);
  const displayLabel = selectedOption
    ? (typeof selectedOption === 'string' ? selectedOption : selectedOption.label)
    : value;

  return (
    <div className="xp-field">
      {label && (
        <label htmlFor={id} className="xp-label">
          {label}
        </label>
      )}
      <div className="xp-select-wrap">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className="xp-select xp-downward-select-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span>{displayLabel}</span>
        </button>
        <ChevronDown size={15} className={`xp-select-arrow${open ? ' xp-select-arrow--open' : ''}`} aria-hidden="true" />
        {open && (
          <div
            ref={menuRef}
            className="xp-downward-select-menu"
            role="listbox"
            aria-labelledby={id}
          >
            {options.map((opt) => {
              const val = typeof opt === 'string' ? opt : opt.value;
              const lbl = typeof opt === 'string' ? opt : opt.label;
              const active = val === value;
              return (
                <button
                  key={val}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`xp-downward-select-option${active ? ' xp-downward-select-option--active' : ''}`}
                  onClick={() => {
                    onChange(val);
                    setOpen(false);
                  }}
                >
                  <span>{lbl}</span>
                  {active && <Check size={14} />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function UserCircleIconSvg({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M15.5 10.5C15.5 8.567 13.933 7 12 7C10.067 7 8.5 8.567 8.5 10.5C8.5 12.433 10.067 14 12 14C13.933 14 15.5 12.433 15.5 10.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M18 20C18 16.6863 15.3137 14 12 14C8.68629 14 6 16.6863 6 20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function EditUser02IconSvg({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14 8.5C14 5.73858 11.7614 3.5 9 3.5C6.23858 3.5 4 5.73858 4 8.5C4 11.2614 6.23858 13.5 9 13.5C11.7614 13.5 14 11.2614 14 8.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M16 20.5C16 16.634 12.866 13.5 9 13.5C5.13401 13.5 2 16.634 2 20.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M21.6887 7.93395L21.0661 7.31132C20.651 6.89623 19.978 6.89623 19.5629 7.31131L16.4211 10.564C16.151 10.8437 16 11.2173 16 11.6061V13H17.3939C17.7827 13 18.1563 12.849 18.436 12.5789L21.6887 9.43711C22.1038 9.02202 22.1038 8.34903 21.6887 7.93395Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function formatDirectoryPhone(phone) {
  const value = String(phone ?? '').trim();
  const compact = value.replace(/[\s()-]/g, '');
  const singapore = /^(?:\+65|0065)(\d+)$/.exec(compact) || /^65(\d{8})$/.exec(compact);
  const local = /^\d{8}$/.test(compact);
  if (!singapore && !local) return { text: value, singapore: false };
  const digits = singapore ? singapore[1] : compact;
  const grouped = digits.replace(/(\d)(?=(?:\d{4})+$)/g, '$1 ');
  return { text: singapore ? `+65 ${grouped}` : grouped, singapore: true };
}

function DirectoryPhone({ phone, name, onCopy }) {
  const formatted = formatDirectoryPhone(phone);
  return (
    <div className="directoryContact">
      {formatted.singapore && <img className="directoryPhoneFlag" src="/flags/sg.svg" alt="Singapore" width={18} height={12} />}
      <span className="cellTruncateText" title={formatted.text}>{formatted.text || '—'}</span>
      {formatted.text && (
        <button type="button" onClick={() => onCopy(phone)} aria-label={`Copy phone for ${name}`} title="Copy phone">
          <Copy size={15} />
        </button>
      )}
    </div>
  );
}

function statusClass(status) {
  switch (status) {
    case 'On Leave':
      return 'statusOnLeave';
    case 'Probation':
      return 'statusProbation';
    case 'Terminated':
      return 'statusTerminated';
    case 'Blocked':
      return 'statusBlocked';
    default:
      return 'statusActive';
  }
}

function highlightParts(text, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [{ text: String(text || ''), mark: false }];
  const str = String(text || '');
  const idx = str.toLowerCase().indexOf(q);
  if (idx === -1) return [{ text: str, mark: false }];
  return [
    { text: str.slice(0, idx), mark: false },
    { text: str.slice(idx, idx + q.length), mark: true },
    { text: str.slice(idx + q.length), mark: false },
  ];
}

export default function EmployeesPage() {
  const { showToast } = useAuth();
  const navigate = useNavigate();
  const profileOrigin = createPath(useLocation());

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [availableSites, setAvailableSites] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Search / Filter / Sort / Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [draftDepartment, setDraftDepartment] = useState('all');
  const [draftStatus, setDraftStatus] = useState('all');
  const [sortKey, setSortKey] = useState('name-asc');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);

  // Portal action menu
  const [activeActionEmp, setActiveActionEmp] = useState(null);
  const [actionMenuPos, setActionMenuPos] = useState(null);

  // Modals & Drawers
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [onboardClosing, setOnboardClosing] = useState(false);
  const [onboardCelebrating, setOnboardCelebrating] = useState(false);
  const [onboardResult, setOnboardResult] = useState(null);
  const onboardTitleRef = useRef(null);
  const lottieContainerRef = useRef(null);
  const [onboardConfirmed, setOnboardConfirmed] = useState(false);
  const [onboardMorphStyle, setOnboardMorphStyle] = useState(null);
  const onboardBtnRef = useRef(null);
  const [siteModalEmp, setSiteModalEmp] = useState(null);
  const [selectedSiteIds, setSelectedSiteIds] = useState([]);
  const [savingSites, setSavingSites] = useState(false);
  const [loginModalEmp, setLoginModalEmp] = useState(null);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRole, setLoginRole] = useState('Employee');
  const [savingLogin, setSavingLogin] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [form, setForm] = useState({
    employeeNumber: '',
    firstName: '',
    lastName: '',
    email: '',
    department: '',
    departmentId: '',
    role: '',
    phone: '',
    site: 'Headquarters',
    siteIds: [],
    status: 'Active',
    joinedDate: new Date().toISOString().slice(0, 10),
    residencyStatus: '',
    workPassType: '',
    fwlApplicability: 'No',
    fwlRateValue: '',
    createLogin: true,
    loginRole: 'Employee',
    tempPassword: '',
  });
  const [siteDropdownOpen, setSiteDropdownOpen] = useState(false);
  const [siteSearch, setSiteSearch] = useState('');
  const [employeeIdError, setEmployeeIdError] = useState('');
  const siteDropdownRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [roleDraft, setRoleDraft] = useState(null);
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const selectedDepartmentForOnboarding = departments.find((department) => department.id === form.departmentId);
  const departmentRoles = selectedDepartmentForOnboarding?.jobRoles || [];

  const searchWrapperRef = useRef(null);
  const filterWrapperRef = useRef(null);
  const sortWrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        api.get('/api/v1/hrms/employees'),
        api.get('/api/v1/hrms/departments').catch(() => ({ data: { departments: [] } })),
      ]);
      if (empRes.data?.success) {
        setEmployees(empRes.data.employees || []);
        setAvailableSites(empRes.data.sites || []);
        setIsAdmin(Boolean(empRes.data.isAdmin));
        setIsSuperAdmin(Boolean(empRes.data.isSuperAdmin));
        setLoadError('');
      } else {
        setLoadError(empRes.data?.message || 'Could not load the employees.');
      }
      setDepartments(deptRes.data?.departments || []);
    } catch (err) {
      setLoadError(err?.response?.data?.message || 'Could not load the employees.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openOnboardMorph = () => {
    const rect = onboardBtnRef.current?.getBoundingClientRect();
    if (rect) {
      const targetW = Math.min(540, window.innerWidth - 32);
      const targetH = Math.min(620, window.innerHeight - 48);
      const dx = rect.left + rect.width / 2 - window.innerWidth / 2;
      const dy = rect.top + rect.height / 2 - window.innerHeight / 2;
      const sx = Math.max(0.18, Math.min(0.6, rect.width / targetW));
      const sy = Math.max(0.06, Math.min(0.3, rect.height / targetH));
      setOnboardMorphStyle({
        '--morph-dx': `${dx}px`,
        '--morph-dy': `${dy}px`,
        '--morph-sx': sx,
        '--morph-sy': sy,
      });
    } else {
      setOnboardMorphStyle(null);
    }
    setOnboardConfirmed(false);
    setOnboardCelebrating(false);
    setOnboardResult(null);
    setRoleDraft(null);
    setEmployeeIdError('');
    setSiteDropdownOpen(false);
    setSiteSearch('');
    setOnboardOpen(true);
    api.get('/api/v1/hrms/employees/next-id')
      .then((res) => {
        if (res.data?.success && res.data.nextId) {
          setForm((prev) => (prev.employeeNumber ? prev : { ...prev, employeeNumber: res.data.nextId }));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!siteDropdownOpen) return undefined;
    const onOutside = (e) => {
      if (siteDropdownRef.current && !siteDropdownRef.current.contains(e.target)) {
        setSiteDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [siteDropdownOpen]);

  useEffect(() => {
    if (!onboardCelebrating || !onboardOpen || !lottieContainerRef.current) return;
    const anim = lottie.loadAnimation({
      container: lottieContainerRef.current,
      renderer: 'svg',
      loop: false,
      autoplay: true,
      path: '/illus-animation/success-tick-crackers.json',
    });
    const timer = setTimeout(() => {
      setOnboardCelebrating(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
      anim.destroy();
    };
  }, [onboardCelebrating, onboardOpen]);

  const finishOnboardClose = useCallback(() => {
    setOnboardOpen(false);
    setOnboardClosing(false);
    onboardBtnRef.current?.focus();
  }, []);

  const closeOnboard = useCallback(() => {
    if (saving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finishOnboardClose();
    else setOnboardClosing(true);
  }, [saving, finishOnboardClose]);

  useEffect(() => {
    if (!onboardOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeOnboard();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onboardOpen, closeOnboard]);

  useEffect(() => {
    if (onboardOpen) onboardTitleRef.current?.focus();
  }, [onboardOpen, onboardResult, saving]);

  useEffect(() => {
    if (!filterOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [filterOpen]);

  useEffect(() => {
    const onMouseDown = (e) => {
      if (sortWrapperRef.current && !sortWrapperRef.current.contains(e.target)) {
        setSortOpen(false);
      }
      if (
        filterWrapperRef.current &&
        !filterWrapperRef.current.contains(e.target) &&
        !e.target?.closest?.('.xp-filter-backdrop')
      ) {
        setFilterOpen(false);
      }
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (!e.target?.closest?.('.actionMenuWrapper') && !e.target?.closest?.('.xp-action-menu-portal')) {
        setActiveActionEmp(null);
      }
    };
    const onScrollOrResize = () => setActiveActionEmp(null);
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const departmentOptions = useMemo(() => {
    const names = departments.length > 0
      ? departments.map((d) => d.name).filter(Boolean)
      : [...new Set(employees.map((e) => e.department).filter((d) => d && d !== 'Unassigned'))];
    return [{ id: 'all', label: 'All Departments' }, ...names.map((name) => ({ id: name, label: name }))];
  }, [departments, employees]);

  const hasActiveFilters = selectedDepartment !== 'all' || selectedStatus !== 'all';

  const matchesSearch = (e, q) =>
    [e.id, e.email, e.name].some((v) => String(v || '').toLowerCase().includes(q));

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return employees.filter((e) => matchesSearch(e, q)).slice(0, 6);
  }, [employees, searchQuery]);

  const displayedEmployees = useMemo(() => {
    let result = [...employees];
    const q = searchQuery.trim().toLowerCase();
    if (q) result = result.filter((e) => matchesSearch(e, q));
    if (selectedDepartment !== 'all') result = result.filter((e) => e.department === selectedDepartment);
    if (selectedStatus !== 'all') result = result.filter((e) => e.status === selectedStatus);

    const time = (e) => new Date(e.joinedDate || 0).getTime();
    switch (sortKey) {
      case 'name-desc':
        result.sort((a, b) => String(b.name || '').localeCompare(String(a.name || '')));
        break;
      case 'email-asc':
        result.sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));
        break;
      case 'email-desc':
        result.sort((a, b) => String(b.email || '').localeCompare(String(a.email || '')));
        break;
      case 'date-desc':
        result.sort((a, b) => time(b) - time(a));
        break;
      case 'date-asc':
        result.sort((a, b) => time(a) - time(b));
        break;
      default:
        result.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    }
    return result;
  }, [employees, searchQuery, selectedDepartment, selectedStatus, sortKey]);

  const totalEmployees = displayedEmployees.length;
  const totalPages = Math.max(1, Math.ceil(totalEmployees / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalEmployees);
  const paginatedEmployees = displayedEmployees.slice(startIndex, endIndex);

  const pageNumbers = useMemo(() => {
    const pages = Array.from(new Set([1, 2, 3, safePage - 1, safePage, safePage + 1, totalPages]))
      .filter((v) => v >= 1 && v <= totalPages)
      .sort((a, b) => a - b);
    return pages.flatMap((v, idx) => (idx && v - pages[idx - 1] > 1 ? [null, v] : [v]));
  }, [safePage, totalPages]);

  const organizationMetrics = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Active' || e.status === 'Probation').length;
    const onLeave = employees.filter((e) => e.status === 'On Leave').length;
    return [
      { label: 'Active & probation', value: active, icon: 'UserGroup03Icon' },
      { label: 'On leave', value: onLeave, icon: 'Calendar01Icon' },
      { label: 'Inactive / other', value: employees.length - active - onLeave, icon: 'UserMinus01Icon' },
    ];
  }, [employees]);

  const suggestionSub = (emp) => {
    const q = searchQuery.trim().toLowerCase();
    if (String(emp.email || '').toLowerCase().includes(q)) return { text: emp.email, highlight: true };
    if (String(emp.employeeNumber || emp.id || '').toLowerCase().includes(q)) return { text: emp.employeeNumber || emp.id, highlight: true };
    return { text: emp.role || 'Team Member', highlight: false };
  };

  const copyContact = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast('Contact copied.', 'success');
    } catch {
      showToast('Unable to copy contact.', 'error');
    }
  };

  const toggleActionMenu = (e, emp) => {
    e.stopPropagation();
    if (activeActionEmp?.id === emp.id) {
      setActiveActionEmp(null);
      setActionMenuPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setActionMenuPos({
      top: rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    setActiveActionEmp(emp);
  };

  const changeStatus = async (emp, status) => {
    setActiveActionEmp(null);
    try {
      const res = await api.put(`/api/v1/hrms/employees/${encodeURIComponent(emp.id)}/status`, { status });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to update status.', 'error');
      setEmployees((prev) => prev.map((item) => (item.id === emp.id ? { ...item, status } : item)));
      showToast(`${emp.name} marked as ${status}.`, 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update status.', 'error');
    }
  };

  const openSiteModal = (emp) => {
    setActiveActionEmp(null);
    setSiteModalEmp(emp);
    setSelectedSiteIds(emp.assignedSiteIds || []);
  };

  const handleSaveSites = async (e) => {
    e.preventDefault();
    if (!siteModalEmp) return;
    setSavingSites(true);
    try {
      const res = await api.put(`/api/v1/hrms/employees/${siteModalEmp.id}/sites`, { siteIds: selectedSiteIds });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to update sites.', 'error');
      showToast(`Updated working site(s) for ${siteModalEmp.name}.`, 'success');
      setSiteModalEmp(null);
      await load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update sites.', 'error');
    } finally {
      setSavingSites(false);
    }
  };

  const handleSaveLogin = async (e) => {
    e.preventDefault();
    if (!loginModalEmp) return;
    if (loginPassword && loginPassword.length < 8) {
      return showToast('Password must be at least 8 characters.', 'error');
    }
    setSavingLogin(true);
    try {
      const res = await api.post('/api/v1/hrms/lifecycle/accounts/provision', {
        employeeId: loginModalEmp.id,
        email: loginModalEmp.email,
        tempPassword: loginPassword || undefined,
        role: loginRole,
      });
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to set password.', 'error');
      const pwdMsg = loginPassword
        ? 'Login password saved!'
        : `Temp password generated: ${res.data.devTemporaryPassword || 'check server log'}`;
      showToast(`${loginModalEmp.email} — ${pwdMsg}`, 'success');
      setLoginModalEmp(null);
      setLoginPassword('');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save login password.', 'error');
    } finally {
      setSavingLogin(false);
    }
  };

  async function createDepartmentRole() {
    const title = roleDraft?.trim();
    const departmentId = selectedDepartmentForOnboarding?.id;
    if (!title || !departmentId || isCreatingRole) return;
    setIsCreatingRole(true);
    try {
      const { data } = await api.post(`/api/v1/hrms/departments/${departmentId}/job-roles`, { title });
      if (!data?.success || !data.role) {
        showToast(data?.message || 'Could not create the job role.', 'error');
        return;
      }
      const { role } = data;
      setDepartments((current) => current.map((department) => {
        if (department.id !== departmentId || department.jobRoles?.some((item) => item.id === role.id)) return department;
        return { ...department, jobRoles: [...(department.jobRoles || []), role].sort((a, b) => a.title.localeCompare(b.title)) };
      }));
      setForm((current) => current.departmentId === departmentId ? { ...current, role: role.title } : current);
      setRoleDraft(null);
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not create the job role.', 'error');
    } finally {
      setIsCreatingRole(false);
    }
  }

  const handleOnboard = async (e) => {
    e.preventDefault();
    if (saving || roleDraft !== null || isCreatingRole) return;
    if (!departmentRoles.some((role) => role.title === form.role)) {
      showToast('Choose a department and one of its job roles.', 'error');
      return;
    }
    if (form.createLogin && form.tempPassword && form.tempPassword.length < 8) {
      return showToast('Password must be at least 8 characters.', 'error');
    }
    setEmployeeIdError('');
    setSaving(true);
    try {
      const res = await api.post('/api/v1/hrms/employees', form);
      if (!res.data?.success) {
        if (res.data?.code === 'DUPLICATE_EMPLOYEE_ID' || res.data?.code === 'INVALID_EMPLOYEE_ID') {
          setEmployeeIdError(res.data.message);
        }
        return showToast(res.data?.message || 'Failed to onboard employee.', 'error');
      }
      const emp = res.data.employee;
      let siteWarning = false;
      if (form.siteIds?.length > 0) {
        const sites = await api.put(`/api/v1/hrms/employees/${emp.id}/sites`, { siteIds: form.siteIds }).catch(() => null);
        siteWarning = !sites?.data?.success;
      }
      let loginEnabled = false;
      let loginWarning = '';
      let temporaryPassword = '';
      if (form.createLogin) {
        try {
          const prov = await api.post('/api/v1/hrms/lifecycle/accounts/provision', {
            employeeId: emp.id,
            email: emp.email,
            tempPassword: form.tempPassword || undefined,
            role: form.loginRole || 'Employee',
          });
          loginEnabled = Boolean(prov.data?.success);
          temporaryPassword = loginEnabled ? (prov.data.devTemporaryPassword || form.tempPassword || '') : '';
          if (!loginEnabled) loginWarning = prov.data?.message || 'Login setup could not be completed.';
        } catch (error) {
          loginWarning = error.response?.data?.message || 'Login setup could not be completed.';
        }
      }
      setOnboardResult({ name: emp.name, loginEnabled, loginWarning, temporaryPassword, siteWarning });
      setOnboardCelebrating(true);
      setOnboardConfirmed(false);
      setForm({
        employeeNumber: '',
        firstName: '',
        lastName: '',
        email: '',
        department: '',
        departmentId: '',
        role: '',
        phone: '',
        site: 'Headquarters',
        siteIds: [],
        status: 'Active',
        joinedDate: new Date().toISOString().slice(0, 10),
        residencyStatus: '',
        workPassType: '',
        fwlApplicability: 'No',
        fwlRateValue: '',
        createLogin: true,
        loginRole: 'Employee',
        tempPassword: '',
      });
      setSiteDropdownOpen(false);
      setSiteSearch('');
      setEmployeeIdError('');
      load();
    } catch (err) {
      const errData = err?.response?.data;
      if (errData?.code === 'DUPLICATE_EMPLOYEE_ID' || errData?.code === 'INVALID_EMPLOYEE_ID') {
        setEmployeeIdError(errData.message);
      }
      showToast(errData?.message || 'Failed to onboard employee.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await api.delete(`/api/v1/hrms/employees/${encodeURIComponent(deleteTarget.id)}`);
      if (!res.data?.success) return showToast(res.data?.message || 'Delete failed.', 'error');
      setEmployees((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Employee removed.', 'success');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete employee.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="xp-employees-page">
      <section className="employeeOverview" aria-labelledby="workforce-overview-title" aria-busy={loading}>
        <div className="employeeOverviewLead">
          <h2 id="workforce-overview-title">Workforce overview</h2>
          <p className="employeeHeadcount">
            <strong>{loading ? '—' : employees.length.toLocaleString()}</strong>
            <span>Total employees</span>
          </p>
          <Link className="employeeDepartmentsLink" to="/dashboard/departments">
            {loading ? 'View departments' : `${departments.length.toLocaleString()} ${departments.length === 1 ? 'department' : 'departments'}`}
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <dl className="organizationMetrics">
          {organizationMetrics.map((metric) => (
            <div key={metric.label} className="statCard">
              <dt>
                <span className="statIcon" aria-hidden="true"
                  style={{ '--stat-icon': `url(/xentra-people-logo/${metric.icon}.svg)` }} />
                {metric.label}
              </dt>
              <dd>
                <strong>{loading ? '—' : metric.value.toLocaleString()}</strong>
                {!loading && employees.length > 0 && (
                  <span>{Math.round(metric.value * 100 / employees.length)}% of workforce</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Directory Panel */}
      <section className="directoryPanel" aria-labelledby="employee-directory-title">
        <div className="controlsRow">
          <div className="controlsLeftGroup">
            <h2 id="employee-directory-title" className="directoryTitle">Employee directory</h2>

            {/* Search with suggestions */}
          <div ref={searchWrapperRef} className="searchWrapper">
            <Search size={15} className="searchIcon" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
                setSearchFocused(true);
              }}
              onFocus={() => setSearchFocused(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  setSearchFocused(false);
                  searchInputRef.current?.blur();
                }
              }}
              placeholder="Search employees"
              className={`searchInput${searchFocused ? ' searchInputFocused' : ''}`}
              aria-label="Search Employees"
              autoComplete="off"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                className="searchClearBtn"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                title="Clear search"
              >
                <X size={12} />
              </button>
            )}

            {searchFocused && searchQuery.trim().length > 0 && searchSuggestions.length > 0 && (
              <div className="searchDropdown" role="listbox" aria-label="Search suggestions">
                {searchSuggestions.map((emp, idx) => {
                  const sub = suggestionSub(emp);
                  return (
                    <div
                      key={emp.id}
                      className={`searchDropdownRow${idx > 0 ? ' searchDropdownRowDivider' : ''}`}
                      onMouseDown={(e) => {
                        if (e.target?.closest('.searchDropdownActions')) return;
                        e.preventDefault();
                        setSearchQuery(emp.name);
                        setSearchFocused(false);
                        navigate(`/dashboard/employees/${emp.id}`);
                      }}
                      role="option"
                      aria-selected="false"
                    >
                      <AvatarRing src={emp.avatar} alt={emp.name} size={40} stroke={2} gap={2} completion={emp.profileCompletion} />
                      <div className="searchDropdownMeta">
                        <span className="searchDropdownName">
                          {highlightParts(emp.name, searchQuery).map((p, i) =>
                            p.mark ? <mark key={i} className="highlight">{p.text}</mark> : <span key={i}>{p.text}</span>
                          )}
                        </span>
                        <span className="searchDropdownSub">
                          {sub.highlight
                            ? highlightParts(sub.text, searchQuery).map((p, i) =>
                                p.mark ? <mark key={i} className="highlight">{p.text}</mark> : <span key={i}>{p.text}</span>
                              )
                            : sub.text}
                        </span>
                      </div>
                      <div className="searchDropdownActions">
                        {emp.email && (
                          <button
                            type="button"
                            className="searchActionBtn"
                            title={`Email ${emp.name}`}
                            aria-label={`Email ${emp.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              window.location.href = `mailto:${emp.email}`;
                            }}
                          >
                            <Mail size={17} />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="searchActionBtn"
                            title="Setup Profile"
                            aria-label={`Setup Profile for ${emp.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/dashboard/employees/${emp.id}/edit/personal`, { state: { profileOrigin } });
                            }}
                          >
                            <UserCheck size={17} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </div>

          {/* Directory filters and sorting */}
          <div className="controlsRightGroup">
            <div className="rightControls">
            <div ref={filterWrapperRef} className="controlWrapper">
              <button
                type="button"
                id="filter-btn"
                className={`iconBtn${filterOpen ? ' iconBtnOpen' : ''}${hasActiveFilters ? ' iconBtnHasBadge' : ''}`}
                onClick={() => {
                  setDraftDepartment(selectedDepartment);
                  setDraftStatus(selectedStatus);
                  setFilterOpen((v) => !v);
                  setSortOpen(false);
                }}
                aria-label="Filter employees"
                title="Filter employees"
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
              </button>

              {filterOpen && createPortal(
                <div
                  className="xp-filter-backdrop"
                  onMouseDown={(e) => {
                    if (e.target === e.currentTarget) setFilterOpen(false);
                  }}
                >
                  <aside className="xp-filter-panel" role="dialog" aria-modal="true" aria-label="Filter employees">
                    <div className="xp-filter-panel-header">
                      <div>
                        <h3 className="xp-filter-panel-title">Filter employees</h3>
                        <p className="xp-filter-panel-sub">Narrow down the employee directory.</p>
                      </div>
                      <button
                        type="button"
                        className="xp-morph-close"
                        onClick={() => setFilterOpen(false)}
                        aria-label="Close filter panel"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="xp-filter-panel-body">
                      <div className="xp-filter-group">
                        <div className="xp-filter-group-title">Department</div>
                        <div className="xp-filter-list">
                          {departmentOptions.map((dept) => (
                            <button
                              key={dept.id}
                              type="button"
                              className={`xp-filter-option${draftDepartment === dept.id ? ' is-active' : ''}`}
                              onClick={() => setDraftDepartment(dept.id)}
                            >
                              <span>{dept.label}</span>
                              {draftDepartment === dept.id && <Check size={15} />}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="xp-filter-group">
                        <div className="xp-filter-group-title">Status</div>
                        <div className="xp-filter-list">
                          {STATUS_OPTIONS.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              className={`xp-filter-option${draftStatus === st.id ? ' is-active' : ''}`}
                              onClick={() => setDraftStatus(st.id)}
                            >
                              <span>{st.label}</span>
                              {draftStatus === st.id && <Check size={15} />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="xp-filter-panel-footer">
                      <Button
                        variant="secondary"
                        className="xp-morph-pill-btn"
                        disabled={draftDepartment === 'all' && draftStatus === 'all'}
                        onClick={() => {
                          setDraftDepartment('all');
                          setDraftStatus('all');
                        }}
                      >
                        Reset
                      </Button>
                      <Button
                        className="xp-morph-pill-btn"
                        onClick={() => {
                          setSelectedDepartment(draftDepartment);
                          setSelectedStatus(draftStatus);
                          setCurrentPage(1);
                          setFilterOpen(false);
                        }}
                      >
                        Apply Filter
                      </Button>
                    </div>
                  </aside>
                </div>,
                document.body
              )}
            </div>

            <div ref={sortWrapperRef} className="controlWrapper">
              <button
                type="button"
                id="sort-btn"
                className={`iconBtn${sortOpen ? ' iconBtnOpen' : ''}`}
                onClick={() => {
                  setSortOpen((v) => !v);
                  setFilterOpen(false);
                }}
                aria-label="Sort employees"
                title="Sort employees"
              >
                <ArrowUpDown size={16} aria-hidden="true" />
              </button>

              {sortOpen && (
                <div className="sortDropdown" role="listbox" aria-labelledby="sort-btn">
                  <div className="sortDropdownHeader">Sort by</div>
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={sortKey === opt.id}
                      className={`sortDropdownItem${sortKey === opt.id ? ' sortDropdownItemActive' : ''}`}
                      onClick={() => {
                        setSortKey(opt.id);
                        setSortOpen(false);
                        setCurrentPage(1);
                      }}
                    >
                      <span>{opt.label}</span>
                      {sortKey === opt.id && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isAdmin && (
            <button ref={onboardBtnRef} type="button" className="onboardBtn" onClick={openOnboardMorph}>
              <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>Onboard Employee</span>
            </button>
          )}
          </div>
        </div>

        <div className="contentAreaWrapper">
          <div className="tableContainer">
            <div className="tableHeader">
              <div>Employee</div>
              <div>Employee ID</div>
              <div>Department</div>
              <div>Email</div>
              <div>Phone number</div>
              <div>Status</div>
              <div className="actionsHeaderCell">Actions</div>
            </div>

            {paginatedEmployees.length > 0 ? (
              paginatedEmployees.map((emp) => (
                <div key={emp.id} className="tableRow">
                  <div
                    className="employeeCell"
                    onClick={() => navigate(`/dashboard/employees/${emp.id}`)}
                    onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/dashboard/employees/${emp.id}`); }}
                    tabIndex={0}
                    role="link"
                    aria-label={`Open the profile of ${emp.name}`}
                  >
                    <AvatarRing src={emp.avatar} alt={emp.name} size={48} stroke={2.5} gap={2} completion={emp.profileCompletion} />
                    <div className="employeeIdentity">
                      <span className="employeeName" title={emp.name}>{emp.name}</span>
                      <span className="employeeRoleText" title={emp.role || '—'}>{emp.role || '—'}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <div className="directoryContact">
                      <span className="cellTruncateText" title={emp.employeeNumber || emp.employeeId || emp.id}>{emp.employeeNumber || emp.employeeId || emp.id || '—'}</span>
                      {(emp.employeeNumber || emp.employeeId || emp.id) && (
                        <button
                          type="button"
                          onClick={() => copyContact(emp.employeeNumber || emp.employeeId || emp.id)}
                          aria-label={`Copy employee ID for ${emp.name}`}
                          title="Copy employee ID"
                        >
                          <Copy size={15} />
                        </button>
                      )}
                    </div>
                    {(() => {
                      const accessLabel = emp.isAdminRow || emp.loginRole === 'Super Admin'
                        ? 'Super Admin'
                        : emp.loginRole === 'Admin'
                          ? 'Admin'
                          : 'Employee';
                      const pillStyle = accessLabel === 'Super Admin'
                        ? { background: '#eef2ff', color: '#3730a3' }
                        : accessLabel === 'Admin'
                          ? { background: '#eff6ff', color: '#1d4ed8' }
                          : { background: '#f2f2f7', color: '#636366' };
                      return (
                        <span
                          title={emp.hasLogin || emp.isAdminRow ? `Access role: ${accessLabel}` : 'No login account yet'}
                          style={{
                            ...pillStyle,
                            display: 'inline-flex',
                            alignItems: 'center',
                            width: 'fit-content',
                            padding: '1px 7px',
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 600,
                            lineHeight: '15px',
                            letterSpacing: '0.01em',
                          }}
                        >
                          {accessLabel}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="tableTextCell"><span className="cellTruncateText">{emp.department || 'Unassigned'}</span></div>

                  <div className="directoryContact">
                    <span className="cellTruncateText" title={emp.email}>{emp.email || '—'}</span>
                    {emp.email && (
                      <button type="button" onClick={() => copyContact(emp.email)} aria-label={`Copy email for ${emp.name}`} title="Copy email">
                        <Copy size={15} />
                      </button>
                    )}
                  </div>

                  <DirectoryPhone phone={emp.phone} name={emp.name} onCopy={copyContact} />

                  <div className="statusCell">
                    <span className={`statusBadge ${statusClass(emp.status)}`}>{emp.status}</span>
                  </div>

                  <div className="actionsCell">
                    <button
                      type="button"
                      className="directoryActionBtn"
                      onClick={() => navigate(`/dashboard/employees/${emp.id}`)}
                      title={`View ${emp.name}`}
                      aria-label={`View ${emp.name}`}
                    >
                      <UserCircleIconSvg size={18} />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        className="directoryActionBtn"
                        onClick={() => navigate(`/dashboard/employees/${emp.id}/edit/personal`, { state: { profileOrigin } })}
                        title="Setup Profile"
                        aria-label={`Setup Profile for ${emp.name}`}
                      >
                        <EditUser02IconSvg size={18} />
                      </button>
                    )}
                    {isAdmin && (
                      <div className="actionMenuWrapper">
                        <button
                          type="button"
                          className={`rowActionBtn${activeActionEmp?.id === emp.id ? ' rowActionBtnActive' : ''}`}
                          onClick={(e) => toggleActionMenu(e, emp)}
                          title="More options"
                          aria-label={`More options for ${emp.name}`}
                          aria-expanded={activeActionEmp?.id === emp.id}
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="emptyState">
                <div className="emptyIconWrap"><User size={24} /></div>
                {loading ? (
                  <h3 className="emptyTitle">Loading Employees…</h3>
                ) : loadError ? (
                  <>
                    <h3 className="emptyTitle">Could not load employees</h3>
                    <p className="emptyDesc">{loadError}</p>
                  </>
                ) : searchQuery.trim() ? (
                  <>
                    <h3 className="emptyTitle">No matching employees</h3>
                    <p className="emptyDesc">Nothing matches &ldquo;{searchQuery.trim()}&rdquo;. Try a different name, e-mail or employee ID.</p>
                  </>
                ) : hasActiveFilters ? (
                  <>
                    <h3 className="emptyTitle">No Employees Found</h3>
                    <p className="emptyDesc">No employee matches the current filters.</p>
                  </>
                ) : (
                  <>
                    <h3 className="emptyTitle">No Employees Found</h3>
                    <p className="emptyDesc">There are currently no employee profiles in this organization.</p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {totalEmployees > 7 && (
          <div className="tableFooter">
            <div className="footerInfo">
              <span className="footerCountText">
                Showing <strong className="footerCountBold">{startIndex + 1}–{endIndex}</strong> of{' '}
                <strong className="footerCountBold">{totalEmployees}</strong>{' '}
                {totalEmployees === 1 ? 'employee' : 'employees'}
              </span>
              <div className="pageSizeSelector">
                <span className="pageSizeLabel">Rows per page:</span>
                <select
                  className="pageSizeSelect"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  aria-label="Rows per page"
                >
                  <option value={7}>7</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="paginationControls">
                <button
                  type="button"
                  className="pageNavBtn"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>
                <div className="pageNumbersGroup">
                  {pageNumbers.map((num, idx) =>
                    num === null ? (
                      <span key={`gap-${idx}`} aria-hidden="true">…</span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        className={`pageNumberBtn${num === safePage ? ' pageNumberBtnActive' : ''}`}
                        onClick={() => setCurrentPage(num)}
                        aria-label={`Page ${num}`}
                        aria-current={num === safePage ? 'page' : undefined}
                      >
                        {num}
                      </button>
                    )
                  )}
                </div>
                <button
                  type="button"
                  className="pageNavBtn"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Portal Row Action Menu */}
      {activeActionEmp && actionMenuPos && createPortal(
        <div
          className="xp-action-menu-portal"
          style={{ top: actionMenuPos.top, right: actionMenuPos.right }}
          role="menu"
        >
          <button type="button" role="menuitem" className="actionMenuItem" onClick={() => openSiteModal(activeActionEmp)}>
            <MapPin size={15} />
            <span>Assign Working Site</span>
          </button>
          {!activeActionEmp.isAdminRow &&
            (isSuperAdmin || !activeActionEmp.loginRole || activeActionEmp.loginRole === 'Employee') && (
            <button
              type="button"
              role="menuitem"
              className="actionMenuItem"
              onClick={() => {
                setLoginModalEmp(activeActionEmp);
                setLoginPassword('');
                setLoginRole(activeActionEmp.loginRole || 'Employee');
                setActiveActionEmp(null);
              }}
            >
              <KeyRound size={15} />
              <span>{activeActionEmp.hasLogin ? 'Manage Login & Role' : 'Create Login & Role'}</span>
            </button>
          )}
          {!activeActionEmp.isAdminRow &&
            (isSuperAdmin || !activeActionEmp.loginRole || activeActionEmp.loginRole === 'Employee') && (
            <>
              <div className="actionMenuDivider" />
              <button type="button" role="menuitem" className="actionMenuItem" onClick={() => changeStatus(activeActionEmp, 'Terminated')}>
                <UserMinus size={15} />
                <span>Terminate</span>
              </button>
              <button type="button" role="menuitem" className="actionMenuItem" onClick={() => changeStatus(activeActionEmp, 'Blocked')}>
                <UserX size={15} />
                <span>Block</span>
              </button>
            </>
          )}
          {!activeActionEmp.isAdminRow && isSuperAdmin && (
            <>
              <div className="actionMenuDivider" />
              <button
                type="button"
                role="menuitem"
                className="actionMenuItem actionMenuItemDanger"
                onClick={() => {
                  const target = activeActionEmp;
                  setActiveActionEmp(null);
                  if (target.id === 'EMP-001') {
                    showToast('The primary Company Administrator cannot be deleted.', 'error');
                    return;
                  }
                  setDeleteTarget(target);
                }}
              >
                <Trash2 size={15} />
                <span>Delete Employee</span>
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* Assign Working Site(s) Modal */}
      <Modal
        open={Boolean(siteModalEmp)}
        onClose={() => setSiteModalEmp(null)}
        title={`Assign Working Site — ${siteModalEmp?.name || ''}`}
        subtitle="Selected site(s) determine where this employee can mark GPS attendance."
      >
        <form onSubmit={handleSaveSites} className="xp-stack">
          {availableSites.length === 0 ? (
            <div className="xp-muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
              No attendance sites are enabled yet. First add a location in{' '}
              <Link to="/dashboard/settings/company/locations" className="xp-auth-link">Settings → Locations</Link>,
              then enable it under{' '}
              <Link to="/dashboard/attendance" className="xp-auth-link">Attendance → Manage Sites</Link>.
            </div>
          ) : (
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {availableSites.map((s) => (
                <label
                  key={s.id}
                  className="xp-row-between xp-selection-card"
                >
                  <div className="xp-row" style={{ gap: 10 }}>
                    <input
                      type="checkbox"
                      checked={selectedSiteIds.includes(s.id)}
                      onChange={() =>
                        setSelectedSiteIds((prev) =>
                          prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                        )
                      }
                    />
                    <div>
                      <strong style={{ display: 'block', fontSize: 13 }}>{s.name}</strong>
                      <span className="xp-muted" style={{ fontSize: 12 }}>
                        {s.latitude != null && s.longitude != null
                          ? `${Number(s.latitude).toFixed(6)}, ${Number(s.longitude).toFixed(6)}`
                          : 'No coordinates set'}
                      </span>
                    </div>
                  </div>
                  <Badge tone={s.mode === 'MANUAL' ? 'neutral' : 'primary'}>
                    {s.mode || 'GPS'} · {s.radiusM ?? 25}m
                  </Badge>
                </label>
              ))}
            </div>
          )}
          <div className="xp-row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <span className="xp-muted" style={{ fontSize: 12 }}>
              Need another site?{' '}
              <Link to="/dashboard/settings/company/locations" className="xp-auth-link" onClick={() => setSiteModalEmp(null)}>
                Add in Settings → Locations
              </Link>
            </span>
            <div className="xp-row" style={{ gap: 8 }}>
              <Button variant="secondary" onClick={() => setSiteModalEmp(null)}>Cancel</Button>
              {availableSites.length > 0 && (
                <Button type="submit" loading={savingSites}>
                  Save Site{selectedSiteIds.length > 1 ? 's' : ''} ({selectedSiteIds.length})
                </Button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Set / Reset Employee Login Password Modal */}
      <Modal
        open={Boolean(loginModalEmp)}
        onClose={() => setLoginModalEmp(null)}
        title={loginModalEmp?.hasLogin ? 'Reset Employee Login Password' : 'Create Employee Login Account'}
        subtitle={loginModalEmp ? `${loginModalEmp.name} (${loginModalEmp.email})` : ''}
      >
        <form onSubmit={handleSaveLogin} className="xp-stack">
          <Input
            id="empLoginPwd"
            type="password"
            label="Initial / New Password (min 8 chars)"
            placeholder="Leave blank to auto-generate a temp password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
          />
          <Select
            id="empLoginRole"
            label="Login Role"
            value={loginRole}
            onChange={(e) => setLoginRole(e.target.value)}
            options={isSuperAdmin ? ['Employee', 'Admin', 'Super Admin'] : ['Employee']}
          />
          {!isSuperAdmin && (
            <p className="xp-muted" style={{ margin: 0, fontSize: 12 }}>
              Only a Super Admin can promote or manage Admin / Super Admin accounts.
            </p>
          )}
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setLoginModalEmp(null)}>Cancel</Button>
            <Button type="submit" loading={savingLogin}>Save Login Password</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name || 'Employee'}`}
        subtitle="This will permanently delete the employee and their profile. This action cannot be undone."
      >
        <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <Button variant="secondary" disabled={isDeleting} onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" loading={isDeleting} onClick={confirmDelete}>Delete Employee</Button>
        </div>
      </Modal>

      {/* Onboard Employee Morph Popup */}
      {onboardOpen && createPortal(
        <div
          className={`xp-morph-backdrop${onboardClosing ? ' xp-morph-backdrop--closing' : ''}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeOnboard();
          }}
          onAnimationEnd={(event) => {
            if (onboardClosing && event.target === event.currentTarget) finishOnboardClose();
          }}
        >
          <div
            className={`xp-morph-dialog${saving || onboardCelebrating || onboardResult ? ' xp-morph-dialog--compact' : ''}`}
            style={onboardMorphStyle || undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby="xp-onboard-morph-title"
            aria-busy={saving}
          >
            <div className="xp-morph-header">
              <div>
                <h2 id="xp-onboard-morph-title" className="xp-morph-title" ref={onboardTitleRef} tabIndex={-1}>
                  {saving ? 'Onboarding employee' : (onboardCelebrating || onboardResult) ? 'Employee onboarded successfully' : 'Onboard Employee'}
                </h2>
                {!saving && !onboardCelebrating && !onboardResult && <p className="xp-morph-subtitle">Add a new employee to your company roster.</p>}
              </div>
            </div>

            <div className="xp-morph-body xp-morph-body--transition" key={saving ? 'loading' : onboardCelebrating ? 'celebrating' : onboardResult ? 'success' : 'form'}>
              {saving ? (
                <div className="xp-onboard-status" role="status">
                  <span className="xp-spinner" aria-hidden="true" />
                  <p>Saving the employee profile and setting up access.</p>
                </div>
              ) : onboardCelebrating ? (
                <div className="xp-onboard-status" role="status">
                  <div ref={lottieContainerRef} className="xp-onboard-lottie" aria-hidden="true" />
                </div>
              ) : onboardResult ? (
                <div className="xp-onboard-status">
                  <img src="/illustrations/Onboard_success.svg" alt="" width={250} height={165} />
                  <p><strong>{onboardResult.name}</strong> has been added to your employee directory.</p>
                  <div className="xp-onboard-access-note">
                    <strong>Note</strong>
                    <p>{onboardResult.loginEnabled
                      ? 'Ask the employee to authenticate by signing in to the Xentra People mobile app with their work account.'
                      : 'Set up the employee’s login from the directory. Once the login is ready, ask them to sign in to the Xentra People mobile app to authenticate.'}</p>
                    {onboardResult.loginWarning && <p>{onboardResult.loginWarning}</p>}
                    {onboardResult.temporaryPassword && (
                      <div className="xp-temp-pwd-card">
                        <div className="xp-temp-pwd-info">
                          <span className="xp-temp-pwd-label">Temporary password</span>
                          <code className="xp-temp-pwd-code">{onboardResult.temporaryPassword}</code>
                        </div>
                        <button
                          type="button"
                          className="xp-temp-pwd-copy"
                          onClick={() => copyContact(onboardResult.temporaryPassword)}
                          aria-label="Copy temporary password"
                          title="Copy temporary password"
                        >
                          <Copy size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                  {onboardResult.siteWarning && <p>Work-site assignment could not be confirmed. Check the employee’s sites in the directory.</p>}
                  <div className="xp-morph-footer">
                    <Button variant="secondary" className="xp-morph-pill-btn" onClick={closeOnboard}>Close</Button>
                    <Button className="xp-morph-pill-btn xp-morph-pill-btn--primary" onClick={() => setOnboardResult(null)}>Continue Onboard</Button>
                  </div>
                </div>
              ) : <form onSubmit={handleOnboard} className="xp-stack xp-profile-form-fields">
                <div className="xp-grid-2">
                  <Input id="ofn" label="First Name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
                  <Input id="oln" label="Last Name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
                </div>
                <Input id="oem" label="Work Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                <div className="xp-grid-2">
                  <Select id="odp" label="Department" required disabled={isCreatingRole} value={form.departmentId}
                    onChange={(event) => {
                      const department = departments.find((item) => item.id === event.target.value);
                      setRoleDraft(null);
                      setForm((current) => ({ ...current, departmentId: department?.id || '', department: department?.name || '', role: '' }));
                    }}
                    options={departments.map((department) => ({ value: department.id, label: department.name }))} />
                  {roleDraft === null ? (
                    <Select id="orl" label="Job Title" required disabled={!selectedDepartmentForOnboarding || isCreatingRole}
                      value={departmentRoles.find((role) => role.title === form.role)?.id || ''}
                      onChange={(event) => {
                        if (event.target.value === CREATE_ROLE) {
                          setRoleDraft('');
                          return;
                        }
                        const role = departmentRoles.find((item) => item.id === event.target.value);
                        setRoleDraft(null);
                        setForm((current) => ({ ...current, role: role?.title || '' }));
                      }}
                      options={selectedDepartmentForOnboarding ? [
                        ...departmentRoles.map((role) => ({ value: role.id, label: role.title })),
                        { value: CREATE_ROLE, label: 'Create Role', icon: Plus },
                      ] : [{ value: '', label: 'Select a department first' }]} />
                  ) : (
                    <div className="xp-field">
                      <label htmlFor="new-department-role" className="xp-label">Job Title</label>
                      <div className="xp-input-wrap">
                        <input
                          id="new-department-role"
                          type="text"
                          className="xp-input"
                          placeholder="Enter new job title"
                          value={roleDraft}
                          autoFocus
                          maxLength={120}
                          disabled={isCreatingRole}
                          onChange={(event) => setRoleDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              createDepartmentRole();
                            } else if (event.key === 'Escape') {
                              event.stopPropagation();
                              setRoleDraft(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="xp-eye-btn"
                          style={!roleDraft.trim() || isCreatingRole ? { opacity: 0.35, cursor: 'not-allowed' } : { color: '#007aff' }}
                          disabled={isCreatingRole || !roleDraft.trim()}
                          onClick={createDepartmentRole}
                          aria-label="Save job title"
                          title="Enter to save"
                        >
                          <CornerDownLeft size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="xp-grid-2">
                  <SingaporePhoneInput id="oph" label="Phone" value={form.phone}
                    onValueChange={(phone) => setForm((current) => ({ ...current, phone }))} />
                  <Input id="ojd" label="Joined Date" type="date" value={form.joinedDate} onChange={(e) => setForm({ ...form, joinedDate: e.target.value })} />
                </div>
                <div className="xp-grid-2">
                  <div className="xp-field">
                    <Input
                      id="oeid"
                      label="Employee ID"
                      placeholder="e.g. EMP-006"
                      value={form.employeeNumber}
                      onChange={(e) => {
                        setEmployeeIdError('');
                        setForm({ ...form, employeeNumber: e.target.value });
                      }}
                    />
                    {employeeIdError && (
                      <span role="alert" style={{ color: '#dc2626', fontSize: 12, marginTop: 4, display: 'block' }}>
                        {employeeIdError}
                      </span>
                    )}
                  </div>
                  <DownwardSelect id="ost" label="Employment Status" value={form.status} onChange={(val) => setForm({ ...form, status: val })} options={['Active', 'Probation']} />
                </div>
                <div className="xp-grid-2">
                  <DownwardSelect
                    id="ors"
                    label="Classification / Residency"
                    value={form.residencyStatus}
                    onChange={(val) =>
                      setForm((prev) => ({
                        ...prev,
                        residencyStatus: val,
                        ...(val === 'Foreign Employee'
                          ? {}
                          : { workPassType: '', fwlApplicability: 'No', fwlRateValue: '' }),
                      }))
                    }
                    options={[
                      { value: '', label: 'Set later in profile setup' },
                      { value: 'Singapore Citizen', label: 'Singapore Citizen (Local · CPF)' },
                      { value: 'Singapore PR', label: 'Singapore PR (Local · CPF)' },
                      { value: 'Foreign Employee', label: 'Foreign Employee (Pass · Levy)' },
                    ]}
                  />
                  {form.residencyStatus === 'Foreign Employee' ? (
                    <DownwardSelect
                      id="owp"
                      label="Work Pass Type"
                      value={form.workPassType}
                      onChange={(val) => setForm((prev) => ({ ...prev, workPassType: val }))}
                      options={[
                        { value: '', label: 'Select pass type' },
                        'EP',
                        'S Pass',
                        'Work Permit',
                        'DP',
                        'LTVP',
                        'Other',
                      ]}
                    />
                  ) : (
                    <div className="xp-field">
                      <span className="xp-label">Statutory Rule</span>
                      <div style={{ padding: '10px 12px', borderRadius: 12, background: '#f7f7fa', fontSize: 12.5, color: '#636366' }}>
                        {form.residencyStatus === 'Singapore Citizen' || form.residencyStatus === 'Singapore PR'
                          ? 'CPF applies using active rate table & DOB (no levy).'
                          : 'Choose Local or Foreign to pre-configure CPF / Levy.'}
                      </div>
                    </div>
                  )}
                </div>
                {form.residencyStatus === 'Foreign Employee' && (
                  <div className="xp-grid-2" style={{ alignItems: 'end' }}>
                    <label className="xp-row" style={{ gap: 8, cursor: 'pointer', fontSize: 13.5, paddingBottom: 10 }}>
                      <input
                        type="checkbox"
                        checked={form.fwlApplicability === 'Yes'}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            fwlApplicability: e.target.checked ? 'Yes' : 'No',
                            ...(e.target.checked ? {} : { fwlRateValue: '' }),
                          }))
                        }
                      />
                      <span>Foreign Worker Levy applies</span>
                    </label>
                    {form.fwlApplicability === 'Yes' && (
                      <Input
                        id="ofwl"
                        type="number"
                        step="0.01"
                        min="0"
                        label="Monthly Levy (SGD)"
                        placeholder="e.g. 450.00"
                        value={form.fwlRateValue}
                        onChange={(e) => setForm((prev) => ({ ...prev, fwlRateValue: e.target.value }))}
                      />
                    )}
                  </div>
                )}
                {availableSites.length > 0 && (
                  <div className="xp-field" ref={siteDropdownRef} style={{ position: 'relative' }}>
                    <span className="xp-label">Working Site(s)</span>
                    <button
                      type="button"
                      className="xp-input"
                      aria-expanded={siteDropdownOpen}
                      aria-haspopup="listbox"
                      onClick={() => setSiteDropdownOpen((o) => !o)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        textAlign: 'left',
                        cursor: 'pointer',
                        minHeight: 42,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                        {(form.siteIds || []).length === 0 ? (
                          <span style={{ color: '#8e8e93' }}>Select working site(s)</span>
                        ) : (
                          availableSites
                            .filter((s) => (form.siteIds || []).includes(s.id))
                            .map((s) => (
                              <span
                                key={s.id}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  background: '#e8f1ff',
                                  color: '#0055cc',
                                  fontSize: 12,
                                  fontWeight: 600,
                                }}
                              >
                                {s.name}
                                <span
                                  role="button"
                                  tabIndex={0}
                                  aria-label={`Remove ${s.name}`}
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    setForm((prev) => ({
                                      ...prev,
                                      siteIds: (prev.siteIds || []).filter((id) => id !== s.id),
                                    }));
                                  }}
                                  onKeyDown={(ev) => {
                                    if (ev.key === 'Enter' || ev.key === ' ') {
                                      ev.stopPropagation();
                                      ev.preventDefault();
                                      setForm((prev) => ({
                                        ...prev,
                                        siteIds: (prev.siteIds || []).filter((id) => id !== s.id),
                                      }));
                                    }
                                  }}
                                  style={{ cursor: 'pointer', opacity: 0.75 }}
                                >
                                  ×
                                </span>
                              </span>
                            ))
                        )}
                      </span>
                      <ChevronDown size={16} style={{ flexShrink: 0, opacity: 0.6, transform: siteDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
                    </button>
                    {siteDropdownOpen && (
                      <div
                        role="listbox"
                        aria-multiselectable="true"
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: 'calc(100% + 4px)',
                          zIndex: 60,
                          background: '#fff',
                          border: '1px solid #e5e5ea',
                          borderRadius: 14,
                          boxShadow: '0 12px 28px rgba(0,0,0,0.12)',
                          padding: 8,
                          maxHeight: 220,
                          overflowY: 'auto',
                        }}
                      >
                        <input
                          type="text"
                          className="xp-input"
                          placeholder="Search working sites…"
                          value={siteSearch}
                          onChange={(e) => setSiteSearch(e.target.value)}
                          style={{ marginBottom: 6, height: 34, fontSize: 13 }}
                        />
                        {availableSites
                          .filter((s) => !siteSearch.trim() || String(s.name || '').toLowerCase().includes(siteSearch.trim().toLowerCase()))
                          .map((s) => {
                            const checked = (form.siteIds || []).includes(s.id);
                            return (
                              <label
                                key={s.id}
                                className="xp-row-between"
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 10,
                                  cursor: 'pointer',
                                  background: checked ? '#f0f6ff' : 'transparent',
                                }}
                              >
                                <div className="xp-row" style={{ gap: 8 }}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setForm((prev) => ({
                                        ...prev,
                                        siteIds: checked
                                          ? prev.siteIds.filter((id) => id !== s.id)
                                          : [...(prev.siteIds || []), s.id],
                                      }))
                                    }
                                  />
                                  <span style={{ fontSize: 13.5 }}>{s.name}</span>
                                </div>
                                <Badge tone={s.mode === 'MANUAL' ? 'neutral' : 'primary'}>{s.mode || 'GPS'}</Badge>
                              </label>
                            );
                          })}
                        {availableSites.filter((s) => !siteSearch.trim() || String(s.name || '').toLowerCase().includes(siteSearch.trim().toLowerCase())).length === 0 && (
                          <div style={{ padding: 10, fontSize: 13, color: '#8e8e93', textAlign: 'center' }}>No matching sites.</div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {/* Login Account & Password Section */}
                <div className="xp-stack" style={{ gap: 10, padding: '12px 14px', borderRadius: 14, background: '#f7f7fa' }}>
                  <label className="xp-row" style={{ gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.createLogin)}
                      onChange={(e) => setForm((prev) => ({ ...prev, createLogin: e.target.checked }))}
                    />
                    <span>Create login account</span>
                  </label>
                  {form.createLogin && (
                    <div className="xp-grid-2">
                      <DownwardSelect
                        id="olr"
                        label="Login Role"
                        value={form.loginRole || 'Employee'}
                        onChange={(val) => setForm((prev) => ({ ...prev, loginRole: val }))}
                        options={isSuperAdmin ? ['Employee', 'Admin', 'Super Admin'] : ['Employee']}
                      />
                      <Input
                        id="opwd"
                        type="password"
                        label="Password (Optional)"
                        placeholder="Min 8 chars, or auto-generate"
                        autoComplete="new-password"
                        value={form.tempPassword}
                        onChange={(e) => setForm((prev) => ({ ...prev, tempPassword: e.target.value }))}
                      />
                    </div>
                  )}
                  {form.createLogin && (
                    <span className="xp-muted" style={{ fontSize: 12 }}>
                      {form.tempPassword
                        ? 'Employee will sign in with this password (prompted to change on first login).'
                        : 'Leave blank to auto-generate a secure temporary password.'}
                    </span>
                  )}
                </div>

                <label className="xp-row xp-confirm-check">
                  <input
                    type="checkbox"
                    checked={onboardConfirmed}
                    onChange={(e) => setOnboardConfirmed(e.target.checked)}
                    required
                  />
                  <span>I confirm that the above details are correct</span>
                </label>
                <div className="xp-morph-footer">
                  <Button variant="secondary" className="xp-morph-pill-btn" onClick={closeOnboard}>Cancel</Button>
                  <Button type="submit" className="xp-morph-pill-btn xp-morph-pill-btn--primary" loading={saving} disabled={roleDraft !== null}>
                    Onboard
                  </Button>
                </div>
              </form>}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
