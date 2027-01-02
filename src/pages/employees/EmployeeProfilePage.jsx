import React, { useEffect, useState } from 'react';
import { createPath, Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { differenceInCalendarDays, differenceInMonths, format, isValid, parseISO } from 'date-fns';
import { Building2, ChevronRight, Clock3, Copy, House, Mail, MapPinned, Phone, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import MonthPicker from '../../components/ui/MonthPicker.jsx';
import { displayShiftTime } from '../../components/ui/TimeField.jsx';
import { Button, CountryFlag, Modal, Select, nationalityCountryCode } from '../../components/ui/UIKit.jsx';
import { latestProfileDocuments } from './profileDocuments.js';
import EmployeeDocuments, { privateEmployeeDocument } from './EmployeeDocuments.jsx';
import '../../styles/employee-profile.scss';

const DIRECTORY = '/dashboard/employees';
const DEFAULT_PHOTO = '/default-profile/default-user-profile.svg';
const ART = '/employee-profile';
const TABS = [
  ['overview', 'Overview', 651],
  ['person-details', 'Personal Details', 662],
  ['attendance', 'Attendance', 657],
  ['documents', 'Documents', 670],
  ['log-histories', 'Log Histories', 644],
];

const HUGE_ICON_PATHS = {
  id: [
    'M8.5 18C10.3135 16.0463 13.667 15.9543 15.5 18M13.9406 12C13.9406 13.1046 13.0688 14 11.9934 14C10.918 14 10.0462 13.1046 10.0462 12C10.0462 10.8954 10.918 10 11.9934 10C13.0688 10 13.9406 10.8954 13.9406 12Z',
    'M9.5 4.00195C6.85561 4.01181 5.44101 4.10427 4.52513 4.97195C3.5 5.94312 3.5 7.5062 3.5 10.6324V15.3692C3.5 18.4954 3.5 20.0584 4.52513 21.0296C5.55025 22.0008 7.20017 22.0008 10.5 22.0008H13.5C16.7998 22.0008 18.4497 22.0008 19.4749 21.0296C20.5 20.0584 20.5 18.4954 20.5 15.3692V10.6324C20.5 7.5062 20.5 5.94312 19.4749 4.97195C18.559 4.10427 17.1444 4.01181 14.5 4.00195',
    'M9.77216 3.63163C9.8681 3.21682 9.91608 3.00942 10.0082 2.84004C10.2229 2.44546 10.6188 2.15548 11.0914 2.0467C11.2943 2 11.5296 2 12 2C12.4704 2 12.7057 2 12.9086 2.0467C13.3812 2.15548 13.7771 2.44545 13.9918 2.84004C14.0839 3.00942 14.1319 3.21682 14.2278 3.63163L14.3111 3.99176C14.4813 4.72744 14.5664 5.09528 14.438 5.37824C14.3549 5.5615 14.2132 5.71842 14.031 5.82911C13.7496 6 13.3324 6 12.4981 6H11.5019C10.6676 6 10.2504 6 9.96901 5.82911C9.78677 5.71842 9.6451 5.5615 9.56197 5.37824C9.43361 5.09528 9.51869 4.72744 9.68886 3.99176L9.77216 3.63163Z',
  ],
  department: [
    'M15.5 11C15.5 9.067 13.933 7.5 12 7.5C10.067 7.5 8.5 9.067 8.5 11C8.5 12.933 10.067 14.5 12 14.5C13.933 14.5 15.5 12.933 15.5 11Z',
    'M15.4827 11.3499C15.8047 11.4475 16.1462 11.5 16.5 11.5C18.433 11.5 20 9.933 20 8C20 6.067 18.433 4.5 16.5 4.5C14.6851 4.5 13.1928 5.8814 13.0173 7.65013',
    'M10.9827 7.65013C10.8072 5.8814 9.31492 4.5 7.5 4.5C5.567 4.5 4 6.067 4 8C4 9.933 5.567 11.5 7.5 11.5C7.85381 11.5 8.19535 11.4475 8.51727 11.3499',
    'M22 16.5C22 13.7386 19.5376 11.5 16.5 11.5',
    'M17.5 19.5C17.5 16.7386 15.0376 14.5 12 14.5C8.96243 14.5 6.5 16.7386 6.5 19.5',
    'M7.5 11.5C4.46243 11.5 2 13.7386 2 16.5',
  ],
  designation: [
    'M15.6 8.40033V12.9003C15.6 14.3915 16.8088 15.6003 18.3 15.6003C19.7912 15.6003 21 14.3915 21 12.9003V12C21 7.02944 16.9706 3 12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C14.0265 21 15.8965 20.3302 17.4009 19.2M15.6 12.0003C15.6 13.9886 13.9882 15.6003 12 15.6003C10.0118 15.6003 8.4 13.9886 8.4 12.0003C8.4 10.0121 10.0118 8.40033 12 8.40033C13.9882 8.40033 15.6 10.0121 15.6 12.0003Z',
  ],
  employmentType: [
    'M14.5 8C14.5 5.23858 12.2614 3 9.5 3C6.73858 3 4.5 5.23858 4.5 8C4.5 10.7614 6.73858 13 9.5 13C12.2614 13 14.5 10.7614 14.5 8Z',
    'M2.5 20C2.5 16.134 5.63401 13 9.5 13C10.5736 13 11.5907 13.2417 12.5 13.6736',
    'M19 18L18 17.5V16M21.5 17.5C21.5 19.433 19.933 21 18 21C16.067 21 14.5 19.433 14.5 17.5C14.5 15.567 16.067 14 18 14C19.933 14 21.5 15.567 21.5 17.5Z',
  ],
  status: [
    'M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z',
    'M8 12.5L10.5 15L16 9',
  ],
  joined: [
    'M6 18C6 18.4644 6 18.6965 6.022 18.8918C6.20482 20.5145 7.48545 21.7952 9.10814 21.978C9.30345 22 9.53562 22 9.99998 22H13C16.2998 22 17.9497 22 18.9749 20.9749C20 19.9498 20 18.2998 20 15L20 8.99998C20 5.70016 20 4.05024 18.9748 3.02512C17.9497 2 16.2998 2 13 2H9.99998C9.53563 2 9.30345 2 9.10814 2.02201C7.48545 2.20483 6.20482 3.48547 6.022 5.10816C6 5.30347 6 5.53565 6 6',
    'M4.07612 11.1183C4 11.3021 4 11.535 4 12.001C4 12.4669 4 12.6999 4.07612 12.8837C4.17761 13.1287 4.37229 13.3234 4.61732 13.4249C4.80109 13.501 5.03406 13.501 5.5 13.501H10.5C10.5002 15.2503 10.511 16.1299 11.0623 16.3858C11.0829 16.3954 11.1037 16.4042 11.1249 16.4124C11.7045 16.6353 12.3999 16.0139 13.7907 14.7711C15.2576 13.4602 15.9912 12.7851 16 11.957C15.9912 11.1289 15.2576 10.4538 13.7907 9.14301C12.3999 7.90018 11.7045 7.27876 11.1249 7.50171C11.1037 7.50985 11.0829 7.51869 11.0623 7.52822C10.5018 7.78844 10.5 8.69318 10.5 10.501H5.5C5.03406 10.501 4.80109 10.501 4.61732 10.5771C4.37229 10.6786 4.17761 10.8733 4.07612 11.1183Z',
  ],
  salary: [
    'M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z',
    'M14.7102 10.0611C14.6111 9.29844 13.7354 8.06622 12.1608 8.06619C10.3312 8.06616 9.56136 9.07946 9.40515 9.58611C9.16145 10.2638 9.21019 11.6571 11.3547 11.809C14.0354 11.999 15.1093 12.3154 14.9727 13.956C14.836 15.5965 13.3417 15.951 12.1608 15.9129C10.9798 15.875 9.04764 15.3325 8.97266 13.8733M11.9734 6.99805V8.06982M11.9734 15.9031V16.998',
  ],
  experience: [
    'M12 12V18',
    'M12 18C10.3264 18 8.86971 19.012 8.11766 20.505C7.75846 21.218 8.27389 22 8.95877 22H15.0412C15.7261 22 16.2415 21.218 15.8823 20.505C15.1303 19.012 13.6736 18 12 18Z',
    'M5 5H3.98471C2.99819 5 2.50493 5 2.20017 5.37053C1.89541 5.74106 1.98478 6.15597 2.16352 6.9858C2.50494 8.57086 3.24548 9.9634 4.2489 11',
    'M19 5H20.0153C21.0018 5 21.4951 5 21.7998 5.37053C22.1046 5.74106 22.0152 6.15597 21.8365 6.9858C21.4951 8.57086 20.7545 9.9634 19.7511 11',
    'M12 12C15.866 12 19 8.8831 19 5.03821C19 4.93739 18.9978 4.83707 18.9936 4.73729C18.9509 3.73806 18.9295 3.23845 18.2523 2.61922C17.5751 2 16.8247 2 15.324 2H8.67596C7.17526 2 6.42492 2 5.74772 2.61922C5.07051 3.23844 5.04915 3.73806 5.00642 4.73729C5.00215 4.83707 5 4.93739 5 5.03821C5 8.8831 8.13401 12 12 12Z',
  ],
  manager: [
    'M8.72123 5.60945C8.1621 4.61908 7.88253 4.1239 8.04661 3.67371C8.21068 3.22353 8.73892 3.0364 9.7954 2.66213L10.695 2.34346C11.3413 2.11449 11.6645 2 12 2C12.3355 2 12.6587 2.11449 13.305 2.34346L14.2046 2.66213C15.2611 3.0364 15.7893 3.22353 15.9534 3.67371C16.1175 4.1239 15.8379 4.61908 15.2788 5.60945L14.7626 6.52365C14.4979 6.99256 14.3655 7.22701 14.1339 7.41087C13.9022 7.59473 13.6875 7.65614 13.2581 7.77895C12.8467 7.89659 12.3777 8 12 8C11.6223 8 11.1533 7.89659 10.7419 7.77895C10.3125 7.65614 10.0978 7.59473 9.86612 7.41087C9.63445 7.22701 9.50209 6.99256 9.23735 6.52365L8.72123 5.60945Z',
    'M10.0793 8L8.42064 15.1438C8.06093 16.6931 7.88108 17.4677 8.08657 18.1961C8.09058 18.2103 8.09469 18.2245 8.09891 18.2386C8.31533 18.9638 8.88063 19.5172 10.0112 20.6238C10.9439 21.5368 11.4103 21.9933 11.9837 21.9999C11.9946 22 12.0054 22 12.0163 21.9999C12.5897 21.9933 13.0561 21.5368 13.9888 20.6238C15.1194 19.5172 15.6847 18.9638 15.9011 18.2386C15.9053 18.2245 15.9094 18.2103 15.9134 18.1961C16.1189 17.4677 15.9391 16.6931 15.5794 15.1438L13.9207 8',
  ],
  level: [
    'M8.64298 3.14559L6.93816 3.93362C4.31272 5.14719 3 5.75397 3 6.75C3 7.74603 4.31272 8.35281 6.93817 9.56638L8.64298 10.3544C10.2952 11.1181 11.1214 11.5 12 11.5C12.8786 11.5 13.7048 11.1181 15.357 10.3544L17.0618 9.56638C19.6873 8.35281 21 7.74603 21 6.75C21 5.75397 19.6873 5.14719 17.0618 3.93362L15.357 3.14559C13.7048 2.38186 12.8786 2 12 2C11.1214 2 10.2952 2.38186 8.64298 3.14559Z',
    'M20.788 11.0972C20.9293 11.2959 21 11.5031 21 11.7309C21 12.7127 19.6873 13.3109 17.0618 14.5072L15.357 15.284C13.7048 16.0368 12.8786 16.4133 12 16.4133C11.1214 16.4133 10.2952 16.0368 8.64298 15.284L6.93817 14.5072C4.31272 13.3109 3 12.7127 3 11.7309C3 11.5031 3.07067 11.2959 3.212 11.0972',
    'M20.3767 16.2661C20.7922 16.5971 21 16.927 21 17.3176C21 18.2995 19.6873 18.8976 17.0618 20.0939L15.357 20.8707C13.7048 21.6236 12.8786 22 12 22C11.1214 22 10.2952 21.6236 8.64298 20.8707L6.93817 20.0939C4.31272 18.8976 3 18.2995 3 17.3176C3 16.927 3.20778 16.5971 3.62334 16.2661',
  ],
  location: [
    'M13.6177 21.367C13.1841 21.773 12.6044 22 12.0011 22C11.3978 22 10.8182 21.773 10.3845 21.367C6.41302 17.626 1.09076 13.4469 3.68627 7.37966C5.08963 4.09916 8.45834 2 12.0011 2C15.5439 2 18.9126 4.09916 20.316 7.37966C22.9082 13.4393 17.599 17.6389 13.6177 21.367Z',
    'M15.5 11C15.5 12.933 13.933 14.5 12 14.5C10.067 14.5 8.5 12.933 8.5 11C8.5 9.067 10.067 7.5 12 7.5C13.933 7.5 15.5 9.067 15.5 11Z',
  ],
  shift: [
    'M21.5 14.0784C20.3003 14.7189 18.9301 15.0821 17.4751 15.0821C12.7491 15.0821 8.91792 11.2509 8.91792 6.52485C8.91792 5.06986 9.28105 3.69968 9.92163 2.5C5.66765 3.49698 2.5 7.31513 2.5 11.8731C2.5 17.1899 6.8101 21.5 12.1269 21.5C16.6849 21.5 20.503 18.3324 21.5 14.0784Z',
  ],
  hours: [
    'M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z',
    'M12 8V12L14 14',
  ],
};

function HugeSvg({ name, color = '#8e8e93' }) {
  const paths = HUGE_ICON_PATHS[name];
  if (!paths) return null;
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" className="xp-employee-profile-icon" style={{ color }} aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

function Icon({ node }) {
  return <img src={`${ART}/141-${node}.svg`} alt="" className="xp-employee-profile-icon" />;
}

function ProfilePhoto({ src, className }) {
  return <img className={className} src={src || DEFAULT_PHOTO} alt="" onError={(event) => {
    if (event.currentTarget.getAttribute('src') !== DEFAULT_PHOTO) event.currentTarget.src = DEFAULT_PHOTO;
  }} />;
}

function profileDate(value, pattern = 'd MMMM yyyy') {
  const clean = typeof value === 'string' && value.trim() !== '—' ? value.trim().slice(0, 10) : '';
  const date = clean ? parseISO(clean) : null;
  return date && isValid(date) ? format(date, pattern) : '';
}

function tenure(value) {
  const date = typeof value === 'string' ? parseISO(value) : null;
  if (!date || !isValid(date)) return '';
  const months = differenceInMonths(new Date(), date);
  if (months < 0) return 'Starts soon';
  const years = Math.floor(months / 12);
  return years ? `${years} ${years === 1 ? 'Year' : 'Years'}` : `${months} ${months === 1 ? 'Month' : 'Months'}`;
}

function ProfileDetail({ label, value, icon, onCopy, className }) {
  return (
    <div className={`xp-employee-profile-detail${className ? ` ${className}` : ''}`}>
      {icon && (typeof icon === 'number' ? <Icon node={icon} /> : icon)}
      <div>
        <dt>{label}</dt>
        <dd>
          {value || '—'}
          {value && onCopy && <button type="button" aria-label={`Copy ${label}`} onClick={() => onCopy(value)}><Icon node={738} /></button>}
        </dd>
      </div>
    </div>
  );
}

export default function EmployeeProfilePage() {
  const { id } = useParams();
  const profileOrigin = createPath(useLocation());
  const [params, setParams] = useSearchParams();
  const { showToast, user } = useAuth();
  const requestedTab = params.get('tab');
  const tab = TABS.some(([key]) => key === requestedTab) ? requestedTab : 'person-details';
  const profilePath = `${DIRECTORY}/${encodeURIComponent(id)}`;
  const editPath = `${profilePath}/edit/personal`;
  const [employee, setEmployee] = useState(null);
  const [details, setDetails] = useState({});
  const [people, setPeople] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [companyInfo, setCompanyInfo] = useState({ companies: [], memberships: [], hasLoginAccount: false });
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantForm, setGrantForm] = useState({ targetCompanyId: '', role: 'Employee' });
  const [savingGrant, setSavingGrant] = useState(false);
  const [unread, setUnread] = useState(0);
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(9);
  const [railOpen, setRailOpen] = useState(true);
  const [workDetails, setWorkDetails] = useState(false);
  const [records, setRecords] = useState(null);
  const [recordError, setRecordError] = useState('');
  const [siteCount, setSiteCount] = useState(null);
  const [employmentHistory, setEmploymentHistory] = useState([]);
  const [totalExpYears, setTotalExpYears] = useState(0);
  const [month, setMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    api.get('/api/v1/hrms/employees', options).then(({ data }) => {
      if (controller.signal.aborted) return;
      setPeople(data.employees || []);
      setIsAdmin(Boolean(data.isAdmin));
      setIsSuperAdmin(Boolean(data.isSuperAdmin));
    }).catch(() => {});
    api.get('/api/v1/hrms/notifications', options).then(({ data }) => {
      if (!controller.signal.aborted) setUnread(data.unreadCount || 0);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setEmployee(null);
    setDetails({});
    setDocuments([]);
    setError('');
    setWorkDetails(false);
    api.get(`/api/v1/hrms/employees/${encodeURIComponent(id)}/edit`, options).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!data.success || !data.employee) throw new Error(data.message || 'Employee not found.');
      setEmployee(data.employee);
      setDetails(data.details || {});
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause.response?.data?.message || cause.message || 'Could not load the profile.');
    });
    api.get(`/api/v1/hrms/employees/${encodeURIComponent(id)}/employment-history`, options)
      .then(({ data }) => {
        if (!controller.signal.aborted && data?.success) {
          setEmploymentHistory(data.entries || []);
          setTotalExpYears(Number(data.totalExperienceYears || 0));
        }
      })
      .catch(() => {});
    Promise.allSettled([
      api.get(`/api/v1/hrms/employees/${encodeURIComponent(id)}/documents`, options),
      api.get('/api/v1/hrms/private-files', { ...options, params: { employeeId: id } }),
    ]).then(([legacy, privateFiles]) => {
      if (controller.signal.aborted) return;
      const privateList = privateFiles.value?.data?.files || [];
      const attachments = [
        ...latestProfileDocuments(privateList, id),
        ...privateList.filter((file) => file.ownerEmployeeId === id && file.category?.startsWith('profile_folder_')),
      ].map(privateEmployeeDocument);
      setDocuments([...attachments, ...(legacy.value?.data?.documents || [])]);
    });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const showAttendance = tab === 'attendance' || tab === 'overview';
    if (!showAttendance && tab !== 'log-histories') return;
    if (tab === 'log-histories' && !isAdmin) return;
    if (tab === 'attendance' && !month) return;
    const controller = new AbortController();
    setRecords(null);
    setRecordError('');
    const url = showAttendance ? '/api/v1/hrms/attendance/timesheet-calendar' : '/api/v1/hrms/lifecycle/audit-events';
    const period = tab === 'overview' ? format(new Date(), 'yyyy-MM') : month;
    api.get(url, { signal: controller.signal, params: showAttendance ? { period } : undefined })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!data.success) throw new Error(data.message || 'Could not load activity.');
        const rows = showAttendance ? data.records : data.events;
        setRecords((rows || []).filter((row) => (row.employee_id || row.entityId) === id));
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setRecordError(cause.response?.data?.message || cause.message || 'Could not load activity.');
      });
    return () => controller.abort();
  }, [id, tab, month, isAdmin]);

  const name = details.full_name || employee?.name;
  const role = details.designation || details.job_title || employee?.role;
  const joined = details.joined_date || employee?.joinedDate;
  const nationality = details.nationality || employee?.nationality;
  const natCode = nationalityCountryCode(nationality);
  const managerName = details.reporting_manager || employee?.manager;
  const manager = managerName && people.find((person) => person.id === managerName || person.name?.toLowerCase() === managerName.toLowerCase());
  const attendanceDays = new Set(records?.filter((row) => row.work_date).map((row) => row.work_date)).size;
  const checkedInDays = new Set(records?.filter((row) => row.work_date && row.check_in).map((row) => row.work_date)).size;
  const assignedSites = people.find((person) => person.id === id)?.assignedSiteIds;
  useEffect(() => {
    if (tab !== 'overview' || Array.isArray(assignedSites)) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setSiteCount(null);
    async function loadSiteCount() {
      const { data } = await api.get('/api/v1/hrms/attendance/overview', options);
      if (!data.success || !Array.isArray(data.sites) || controller.signal.aborted) return;
      const populatedSites = data.sites.filter((site) => site.assignedCount > 0);
      const siteDetails = await Promise.all(populatedSites.map(async (site) => {
        const { data: detail } = await api.get(`/api/v1/hrms/attendance/sites/${encodeURIComponent(site.id)}`, options);
        if (!detail.success || !Array.isArray(detail.members)) throw new Error('Site members unavailable.');
        return detail.members;
      }));
      if (!controller.signal.aborted) {
        setSiteCount(siteDetails.filter((members) => members.some((member) => member.employee_id === id)).length);
      }
    }
    loadSiteCount().catch(() => {});
    return () => controller.abort();
  }, [assignedSites, id, tab]);
  const assignedSiteCount = assignedSites?.length ?? siteCount;
  const loadCompanyAccess = (signal) => {
    if (!isAdmin) return;
    api.get(`/api/v1/hrms/employees/${encodeURIComponent(id)}/companies`, signal ? { signal } : undefined)
      .then(({ data }) => {
        if (signal?.aborted) return;
        if (data?.success) {
          setCompanyInfo({
            companies: data.companies || [],
            memberships: data.memberships || [],
            hasLoginAccount: Boolean(data.hasLoginAccount),
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    loadCompanyAccess(controller.signal);
    return () => controller.abort();
  }, [id, isAdmin, user?.companyId]);

  const grantableCompanies = companyInfo.companies.filter(
    (c) => !companyInfo.memberships.some((m) => String(m.id) === String(c.id))
  );

  async function handleGrantCompany(event) {
    event.preventDefault();
    if (!grantForm.targetCompanyId || savingGrant) return;
    setSavingGrant(true);
    try {
      const { data } = await api.post(`/api/v1/hrms/employees/${encodeURIComponent(id)}/grant-company`, grantForm);
      if (!data?.success) {
        showToast(data?.message || 'Could not grant company access.', 'error');
        return;
      }
      showToast(data.message || 'Company access granted.', 'success');
      setGrantOpen(false);
      setGrantForm({ targetCompanyId: '', role: 'Employee' });
      loadCompanyAccess();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not grant company access.', 'error');
    } finally {
      setSavingGrant(false);
    }
  }

  async function handleRevokeCompany(targetCompanyId, companyName) {
    try {
      const { data } = await api.delete(`/api/v1/hrms/employees/${encodeURIComponent(id)}/revoke-company/${targetCompanyId}`);
      if (!data?.success) {
        showToast(data?.message || 'Could not revoke access.', 'error');
        return;
      }
      showToast(`Revoked access to ${companyName}.`, 'success');
      loadCompanyAccess();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Could not revoke access.', 'error');
    }
  }

  const expiryDays = [details.identity_doc_expiry_date, details.passport_expiry_date, details.work_pass_expiry_date]
    .filter(Boolean)
    .map((date) => differenceInCalendarDays(parseISO(date), new Date()));
  const expiryCount = expiryDays.filter((days) => days <= 30).length;
  const expiredCount = expiryDays.filter((days) => days < 0).length;
  const department = details.main_department || employee?.department;
  const about = [
    role && department && department !== 'Unassigned' ? `${name} works as ${role} in ${department}.`
      : role ? `${name} works as ${role}.` : null,
    profileDate(joined) && `Joined on ${profileDate(joined)}.`,
    managerName && `Reports to ${manager?.name || managerName}.`,
  ].filter(Boolean).join(' ');
  const overviewContacts = [
    ['Email', details.work_email || employee?.email, Mail, true],
    ['Mobile', details.personal_mobile_number || employee?.phone, Phone, true],
    ['Address', [details.address_line1, details.address_line2, details.postal_code].filter(Boolean).join(', ') || employee?.address, House, false],
  ];
  const salary = details.basic_salary != null && details.basic_salary !== ''
    ? `SGD ${Number.isFinite(Number(details.basic_salary)) ? Number(details.basic_salary).toLocaleString('en-SG', { maximumFractionDigits: 2 }) : details.basic_salary}`
    : '';
  const filtered = [...people]
    .sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true }))
    .filter((person) =>
      `${person.name || ''} ${person.role || ''} ${person.id || ''}`.toLowerCase().includes(query.trim().toLowerCase())
    );

  async function copy(value, message) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(message, 'success');
    } catch {
      showToast('Could not copy to the clipboard.', 'error');
    }
  }

  async function download(doc) {
    const url = doc.downloadUrl || doc.url;
    if (!url) return;
    try {
      const path = new URL(url, window.location.origin);
      const privateFile = /^\/api\/v1\/hrms\/private-files\/[a-f0-9-]+\/download$/i.test(path.pathname);
      if (!privateFile && !path.pathname.startsWith(`/api/v1/hrms/employees/${encodeURIComponent(id)}/documents/`)) {
        if (path.protocol === 'https:' || path.protocol === 'http:') window.open(path.href, '_blank', 'noopener,noreferrer');
        return;
      }
      const { data } = await api.get(path.pathname + path.search, { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = doc.name || 'employee-document';
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      showToast('Could not open the document.', 'error');
    }
  }

  function documentList(items, showEmptyIllustration = false) {
    if (items.length && !showEmptyIllustration) {
      return items.map((doc) => (
        <button className="xp-employee-profile-document" key={doc.id || doc.url || doc.name} type="button"
          onClick={() => download(doc)} disabled={!doc.downloadUrl && !doc.url}>
          <span className="xp-employee-profile-folder-badge" aria-hidden="true">
            <span className="xp-employee-profile-folder-icon" />
          </span>
          <span><strong>{doc.title || doc.name || 'Document'}</strong><small>{profileDate(doc.createdAt || doc.uploadedAt, 'EEE, d MMM yyyy')}</small></span>
          <Icon node={742} />
        </button>
      ));
    }
    if (showEmptyIllustration) {
      const folderEntries = items.length
        ? items.map((doc) => ({
            key: doc.id || doc.url || doc.name,
            title: doc.title || doc.name || 'Document',
            meta: profileDate(doc.createdAt || doc.uploadedAt, 'EEE, d MMM yyyy') || 'Uploaded',
            doc,
          }))
        : [
            { key: 'passport', title: PROFILE_DOCUMENTS.profile_passport, meta: 'No files yet' },
            { key: 'residency', title: PROFILE_DOCUMENTS.profile_residential_status, meta: 'No files yet' },
          ];
      return (
        <>
          {items.length === 0 && (
            <div className="xp-employee-profile-empty">
              <img src="/illustrations/Upload_documents.svg" alt="" width={220} height={174} />
              <h4>No documents uploaded yet</h4>
              <p>Uploaded employee documents and records will appear here.</p>
            </div>
          )}
          <section className="xp-employee-profile-recent-uploads" aria-label="Recent Uploads">
            <h4>Recent Uploads</h4>
            <div className="xp-employee-profile-folder-grid">
              {folderEntries.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  className="xp-employee-profile-folder-card"
                  disabled={!entry.doc || (!entry.doc.downloadUrl && !entry.doc.url)}
                  onClick={() => entry.doc && download(entry.doc)}
                >
                  <span className="xp-employee-profile-folder-badge" aria-hidden="true">
                    <span className="xp-employee-profile-folder-icon" />
                  </span>
                  <span className="xp-employee-profile-folder-meta">
                    <strong>{entry.title}</strong>
                    <small>{entry.meta}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      );
    }
    return <p className="xp-employee-profile-muted">No documents available.</p>;
  }

  const personalFields = [
    ['Full Name', name, 795],
    ['Legal Name (Official)', details.legal_name, 795],
    ['Preferred Name', details.preferred_name, 795],
    ['Passport Number', details.passport_number, 923],
    ['Gender', details.gender || employee?.gender, 825],
    ['Date of Birth', profileDate(details.date_of_birth || employee?.dateOfBirth), 807],
    ['Nationality', nationality, natCode ? <CountryFlag code={natCode} /> : undefined],
    ['Marital Status', details.marital_status, 867],
    ['Languages Known', details.languages_known || details.preferred_language, 881],
    ['Residential Status', details.residency_status, 898],
    ...(details.work_pass_type ? [['Work Pass Type', details.work_pass_type, 923]] : []),
    ...(details.pr_effective_date ? [['PR Effective Date', profileDate(details.pr_effective_date), 807]] : []),
    ...(details.cpf_contribution_config ? [['CPF Arrangement', details.cpf_contribution_config, 898]] : []),
    ...(details.fwl_applicability === 'Yes' ? [['Foreign Worker Levy', details.fwl_rate_value ? `SGD ${details.fwl_rate_value}/mo` : 'Applicable', 898]] : []),
    ['Blood Group', details.blood_group, 830],
  ];
  const empStatus = details.employment_status || employee?.status;
  const workFields = [
    ['Job Title', role, <HugeSvg name="designation" />],
    ['Department', details.main_department || employee?.department, <HugeSvg name="department" />],
    ['Manager', managerName, <HugeSvg name="manager" />],
    ['Employment Type', details.employment_type, <HugeSvg name="employmentType" />],
    ['Employment Status', empStatus, <HugeSvg name="status" color={empStatus === 'Active' ? '#16a34a' : '#8e8e93'} />],
    ['Date Joined', profileDate(joined), <HugeSvg name="joined" />],
    ['Work Location', details.work_location || employee?.site, <HugeSvg name="location" />],
    ['Employee Level', details.employee_level || details.employee_grade, <HugeSvg name="level" />],
    ['Job Experience', employmentHistory.length > 0 ? `${totalExpYears} yrs (${employmentHistory.length} records)` : details.job_experience, <HugeSvg name="experience" />],
    ['Shift Start Time', details.shift_start_time ? displayShiftTime(details.shift_start_time) : '', <HugeSvg name="shift" />],
    ['Shift End Time', details.shift_end_time ? displayShiftTime(details.shift_end_time) : '', <HugeSvg name="hours" />],
    ...(isAdmin ? [['Salary (SGD)', salary, <HugeSvg name="salary" />]] : []),
  ];
  const safeMapLink = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? url.trim() : '');
  const emergencyFields = [
    ['Contact Name', details.primary_contact_name],
    ['Relationship', details.primary_contact_relationship],
    ['Phone Number', details.primary_contact_phone],
    ['Email Address', details.primary_contact_email],
    ['Address', details.primary_contact_address],
    ['Country', details.primary_contact_country],
  ];

  return (
    <div className={`xp-employee-profile${railOpen ? '' : ' xp-employee-profile--collapsed'}`}>
      <aside className="xp-employee-profile-rail" aria-label="Employee navigation">
        <div className="xp-employee-profile-brand">
          <Link to={DIRECTORY} aria-label="Back to Employees">
            <img src="/xentra-people-logo/xentra-sidebar-logo.svg" alt="Xentra People" style={{ height: 32, width: 'auto', display: 'block' }} />
          </Link>
          <button type="button" onClick={() => setRailOpen((open) => !open)} aria-expanded={railOpen}
            aria-controls="employee-profile-people" aria-label={railOpen ? 'Hide employee list' : 'Show employee list'}>
            <Icon node={544} />
          </button>
        </div>
        {railOpen && (
          <>
            <div id="employee-profile-people" className="xp-employee-profile-people">
              <h2>Employees</h2>
              <div className="xp-employee-profile-search">
                <Icon node={788} />
                <input type="search" aria-label="Search Employees" placeholder="Search Employees" value={query}
                  onChange={(event) => { setQuery(event.target.value); setLimit(9); }} />
              </div>
              <nav aria-label="Employees">
                {filtered.slice(0, limit).map((person) => (
                  <Link
                    key={person.id}
                    to={`${DIRECTORY}/${encodeURIComponent(person.id)}`}
                    aria-current={person.id === id ? 'page' : undefined}
                  >
                    <ProfilePhoto src={person.avatar} className="xp-employee-profile-list-photo" />
                    <span><strong>{person.name}</strong><small>{person.role}</small></span>
                    <Icon node={765} />
                  </Link>
                ))}
              </nav>
              {filtered.length > limit && <button type="button" className="xp-employee-profile-more" onClick={() => setLimit((size) => size + 9)}>Load More <Icon node={783} /></button>}
              {query && filtered.length === 0 && <p className="xp-employee-profile-muted">No employees match your search.</p>}
            </div>
            <p className="xp-employee-profile-credit">Powered by <u>Dort Asia</u></p>
          </>
        )}
      </aside>

      <main className="xp-employee-profile-main" key={id}>
        <header className="xp-employee-profile-banner">
          <div><h1>Employee Profile</h1><p>Manage Your Employee Profile</p></div>
          <nav className="xp-employee-profile-tools" aria-label="Profile actions">
            <Link to="/dashboard/settings" aria-label="Settings" title="Settings"><Icon node={565} /></Link>
            <Link to="/dashboard/notifications" aria-label="Notifications" title="Notifications" data-unread={unread > 0 || undefined}><Icon node={562} /></Link>
            <button type="button" aria-label="Copy profile link" title="Copy profile link"
              onClick={() => copy(new URL(profilePath, window.location.origin).href, 'Profile link copied.')}><Icon node={572} /></button>
            {isAdmin && <Link to={editPath} state={{ profileOrigin }} aria-label="Setup Profile" title="Setup Profile"><Icon node={568} /></Link>}
          </nav>
        </header>

        {error ? <p className="xp-employee-profile-state" role="alert">{error}</p> : !employee ? (
          <div className="xp-employee-profile-state" role="status" aria-label="Loading employee profile"><span className="xp-spinner" /></div>
        ) : (
          <div className="xp-employee-profile-content">
            <div className="xp-employee-profile-identity">
              <ProfilePhoto src={details.avatar || employee.avatar} className="xp-employee-profile-hero-photo" />
              <div className="xp-employee-profile-name"><h2>{name}</h2>{role && <p>{role}</p>}</div>
              <dl className="xp-employee-profile-tenure">
                <div><dt>Date Joined</dt><dd>{profileDate(joined, 'EEE, d MMM yyyy') || '—'}</dd></div>
                <div><dt>Current Tenure</dt><dd>{tenure(joined) || '—'}</dd></div>
              </dl>
            </div>

            <nav className="xp-employee-profile-tabs" aria-label="Employee profile sections">
              {TABS.filter(([key]) => key !== 'log-histories' || isAdmin).map(([key, label, icon]) => (
                <button type="button" key={key} aria-current={tab === key ? 'page' : undefined}
                  onClick={() => setParams({ tab: key }, { replace: true })}><Icon node={icon} />{label}</button>
              ))}
            </nav>

            <div className="xp-employee-profile-columns">
              <section className="xp-employee-profile-card xp-employee-profile-section">
                {tab === 'person-details' ? (
                  <>
                    <header className="xp-employee-profile-card-head">
                      <div><h3>Person Details</h3><p>{workDetails ? 'Work Details of Employee' : 'Personal Details of Employee'}</p></div>
                      <div className="xp-employee-profile-detail-nav">
                        <button type="button" aria-label="Show personal details" disabled={!workDetails} onClick={() => setWorkDetails(false)}><Icon node={945} /></button>
                        <span>{workDetails ? 'Work Details' : 'Personal Details'}</span>
                        <button type="button" aria-label="Show work details" disabled={workDetails} onClick={() => setWorkDetails(true)}><Icon node={942} /></button>
                      </div>
                    </header>
                    <dl className="xp-employee-profile-detail-grid">
                      {(workDetails ? workFields : personalFields).map(([label, value, icon]) => <ProfileDetail key={label} label={label} value={value} icon={icon} />)}
                    </dl>
                    {!workDetails && (
                      <>
                        <section className="xp-employee-profile-address">
                          <h3>Residential Address</h3>
                          <dl>
                            <ProfileDetail
                              label="Singapore Residential Address"
                              value={
                                (() => {
                                  const structured = [
                                    details.block_house_no,
                                    details.street_name,
                                    details.unit_number,
                                    details.postal_code ? `Singapore ${details.postal_code}` : '',
                                  ].filter(Boolean).join(', ');
                                  const text = structured || details.address_line1 || employee.address;
                                  return safeMapLink(details.current_address_map_link) ? (
                                    <>
                                      {text || 'Address provided'}{' '}
                                      <a href={safeMapLink(details.current_address_map_link)} target="_blank" rel="noreferrer" className="xp-auth-link" style={{ fontSize: 12, marginLeft: 6 }}>
                                        View on maps ↗
                                      </a>
                                    </>
                                  ) : text;
                                })()
                              }
                            />
                            {(details.overseas_address_line1 || details.overseas_country) && (
                              <ProfileDetail
                                label="Permanent Overseas Address"
                                value={[
                                  details.overseas_address_line1,
                                  details.overseas_city,
                                  details.overseas_state_province,
                                  details.overseas_postal_code,
                                  details.overseas_country,
                                ].filter(Boolean).join(', ')}
                              />
                            )}
                          </dl>
                        </section>

                        {employmentHistory.length > 0 && (
                          <section className="xp-employee-profile-address">
                            <h3>Employment History ({totalExpYears} yrs total)</h3>
                            <ul className="xp-employee-profile-records" style={{ marginTop: 8 }}>
                              {employmentHistory.map((item) => (
                                <li key={item.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                                  <strong>{item.designation} · {item.employerName}</strong>
                                  <span>
                                    {item.country}{item.industry ? ` · ${item.industry}` : ''} · {item.startDate} to {item.isOngoing ? 'Present' : (item.endDate || '—')}
                                  </span>
                                  {item.responsibilities && <small style={{ color: '#636366' }}>{item.responsibilities}</small>}
                                </li>
                              ))}
                            </ul>
                          </section>
                        )}

                        <section className="xp-employee-profile-address">
                          <h3>Contact &amp; Emergency Details</h3>
                          <dl>
                            <ProfileDetail label="Primary Mobile" value={details.personal_mobile_number || employee.phone} icon={604} />
                            <ProfileDetail label="Secondary Mobile" value={details.secondary_mobile_number} icon={604} />
                            <ProfileDetail label="Primary Email" value={details.work_email || employee.email} icon={630} />
                            <ProfileDetail label="Secondary Email" value={details.personal_email} icon={630} />
                          </dl>
                          {emergencyFields.some(([, v]) => v) && (
                            <dl style={{ marginTop: 12 }}>
                              {emergencyFields.map(([label, value]) => (
                                <ProfileDetail key={label} label={`Emergency · ${label}`} value={value} />
                              ))}
                            </dl>
                          )}
                        </section>
                      </>
                    )}
                  </>
                ) : tab === 'overview' ? (
                  <div className="xp-profile-overview">
                    <header className="xp-employee-profile-card-head"><div><h3>Overview</h3><p>Employee overall details</p></div></header>
                    <div className="xp-profile-overview-metrics">
                      <button type="button" className="xp-profile-overview-metric" onClick={() => {
                        setMonth(format(new Date(), 'yyyy-MM'));
                        setParams({ tab: 'attendance' }, { replace: true });
                      }}>
                        <span><Clock3 />Attendance<ChevronRight /></span>
                        <small>{attendanceDays ? `${checkedInDays} of ${attendanceDays} recorded days this month` : recordError ? 'Attendance unavailable' : 'This month'}</small>
                        <strong className="is-attendance">{attendanceDays ? `${Math.round(checkedInDays / attendanceDays * 100)}%` : '—'}</strong>
                      </button>
                      <Link to="/dashboard/sites" className="xp-profile-overview-metric">
                        <span><MapPinned />Sites Assigned<ChevronRight /></span>
                        <strong>{assignedSiteCount == null ? '—' : String(assignedSiteCount).padStart(2, '0')}</strong>
                      </Link>
                      <button type="button" className="xp-profile-overview-metric" onClick={() => setParams({ tab: 'documents' }, { replace: true })}>
                        <span><TriangleAlert />Expiry Alerts<ChevronRight /></span>
                        <small>{expiredCount ? `${expiredCount} expired` : 'Next 30 days'}</small>
                        <strong className={expiryCount ? 'is-expiry' : undefined}>{String(expiryCount).padStart(2, '0')}</strong>
                      </button>
                    </div>
                    <section className="xp-profile-overview-about">
                      <h3>About {name}</h3>
                      <p>{details.bio || about || 'No profile summary available.'}</p>
                    </section>
                    <dl className="xp-profile-overview-contacts">
                      {overviewContacts.map(([label, value, ContactIcon, canCopy]) => (
                        <div key={label}>
                          <ContactIcon aria-hidden="true" />
                          <div>
                            <dt>{label}</dt>
                            <dd>
                              <span title={value || undefined}>{value || '—'}</span>
                              {value && canCopy && <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => copy(value, `${label} copied.`)}><Copy size={16} /></button>}
                            </dd>
                          </div>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : tab === 'documents' ? (
                  <EmployeeDocuments employeeId={id} documents={documents} details={details} isAdmin={isAdmin}
                    renderDocuments={documentList} onUpload={(file) => setDocuments((current) => [file, ...current])} />
                ) : (
                  <>
                    <header className="xp-employee-profile-card-head">
                      <h3>{tab === 'attendance' ? 'Attendance' : 'Log Histories'}</h3>
                      {tab === 'attendance' && <MonthPicker label="Attendance month" value={month} onChange={setMonth} />}
                    </header>
                    {tab === 'log-histories' && !isAdmin ? <p>Log history is available to administrators.</p>
                      : recordError ? <p role="alert">{recordError}</p>
                      : !records ? <p role="status">Loading activity…</p>
                      : records.length === 0 ? (
                        tab === 'attendance' ? (
                          <div className="xp-employee-profile-empty">
                            <img src="/illustrations/Post_Attendance.svg" alt="" width={180} height={233} />
                            <h4>No attendance records yet</h4>
                            <p>Check-ins and attendance logs for this month will appear here once recorded.</p>
                          </div>
                        ) : <p className="xp-employee-profile-muted">No records available.</p>
                      )
                      : <ul className="xp-employee-profile-records">{records.map((row, index) => (
                        <li key={row.id || `${row.work_date}-${index}`}>
                          <strong>{tab === 'attendance' ? profileDate(row.work_date) : row.action?.replaceAll('_', ' ')}</strong>
                          <span>{tab === 'attendance' ? row.site : profileDate(row.createdAt)}</span>
                        </li>
                      ))}</ul>}
                  </>
                )}
              </section>

              <aside className="xp-employee-profile-card xp-employee-profile-summary" aria-label="Employee summary">
                <section>
                  <h3>Employee Summary</h3>
                  <p className="xp-employee-profile-muted">Quick Summary about employee</p>
                  <dl>
                    <ProfileDetail label="Employee ID" value={details.employee_number || employee.id} icon={734} onCopy={(value) => copy(value, 'Employee ID copied.')} />
                    <ProfileDetail label="Email" value={details.work_email || employee.email} icon={630} onCopy={(value) => copy(value, 'Email copied.')} />
                    <ProfileDetail label="Mobile" value={details.personal_mobile_number || employee.phone} icon={604} onCopy={(value) => copy(value, 'Mobile number copied.')} />
                  </dl>
                </section>
                <section>
                  <h3>Work Details</h3>
                  <dl>
                    <ProfileDetail label="Job Title" value={role} />
                    <ProfileDetail label="Department" value={details.main_department || employee.department} />
                    <ProfileDetail label="Manager" value={manager ? <Link to={`${DIRECTORY}/${encodeURIComponent(manager.id)}`}>{manager.name}</Link> : managerName} />
                    {isAdmin && <ProfileDetail label="Salary" value={salary} className="xp-employee-profile-salary" />}
                  </dl>
                </section>
                <section><h3>Documents</h3>{documentList(documents.slice(0, 2))}</section>
                {isAdmin && (
                  <section>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ margin: 0 }}>Company Access</h3>
                      {isSuperAdmin && grantableCompanies.length > 0 && companyInfo.hasLoginAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setGrantForm({ targetCompanyId: grantableCompanies[0].id, role: 'Employee' });
                            setGrantOpen(true);
                          }}
                          style={{
                            border: 'none',
                            background: 'none',
                            color: '#007aff',
                            fontSize: 12.5,
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <Plus size={13} aria-hidden="true" /> Grant
                        </button>
                      )}
                    </div>
                    {companyInfo.memberships.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                        {companyInfo.memberships.map((m) => {
                          const canRevoke = isSuperAdmin && companyInfo.memberships.length > 1 && String(m.id) !== String(user?.companyId);
                          return (
                            <div
                              key={m.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 10px',
                                borderRadius: 12,
                                background: '#f7f7fa',
                                fontSize: 12.5,
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                <Building2 size={14} style={{ color: '#007aff', flexShrink: 0 }} aria-hidden="true" />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, color: '#1c1c1e' }}>
                                  {m.name}
                                </span>
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                                <span style={{ color: '#8e8e93', fontSize: 11.5 }}>{m.loginRole || m.role}</span>
                                {canRevoke && (
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeCompany(m.id, m.name)}
                                    title={`Revoke ${m.name}`}
                                    aria-label={`Revoke access to ${m.name}`}
                                    style={{ border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer', padding: 2, display: 'inline-flex' }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="xp-employee-profile-muted" style={{ marginTop: 6, fontSize: 12.5 }}>
                        {companyInfo.hasLoginAccount
                          ? 'Assigned to current workspace.'
                          : 'Create a login account first to grant multi-company access.'}
                      </p>
                    )}
                    {isSuperAdmin && companyInfo.companies.length <= 1 && (
                      <p className="xp-employee-profile-muted" style={{ marginTop: 6, fontSize: 12 }}>
                        Add another company from the bottom-left workspace menu to share access.
                      </p>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </div>
        )}
      </main>

      <Modal open={grantOpen} onClose={() => setGrantOpen(false)} title={`Grant Company Access — ${name || ''}`}>
        <form onSubmit={handleGrantCompany} className="xp-stack" style={{ gap: 14 }}>
          <p className="xp-muted" style={{ margin: 0, fontSize: 13 }}>
            Allow <strong>{details.work_email || employee?.email}</strong> to sign into another company using their existing password. They will see a <strong>Choose company</strong> picker after login.
          </p>
          <Select
            id="gc-company"
            label="Target Company"
            required
            value={grantForm.targetCompanyId}
            onChange={(e) => setGrantForm((f) => ({ ...f, targetCompanyId: e.target.value }))}
            options={grantableCompanies.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Select
            id="gc-role"
            label="Role in Target Company"
            value={grantForm.role}
            onChange={(e) => setGrantForm((f) => ({ ...f, role: e.target.value }))}
            options={['Employee', 'Admin', 'Super Admin']}
          />
          <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <Button variant="secondary" onClick={() => setGrantOpen(false)} disabled={savingGrant}>Cancel</Button>
            <Button type="submit" loading={savingGrant}>Grant Access</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
