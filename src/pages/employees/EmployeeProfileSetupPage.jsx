import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, parsePath, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BriefcaseBusiness, ClipboardCheck, Contact, MapPin, Upload, UserRound } from 'lucide-react';
import { format, isValid, parseISO } from 'date-fns';
import { api, uploadFile } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, InternationalPhoneInput, Select, SingaporePhoneInput } from '../../components/ui/UIKit.jsx';
import ProfilePhotoCrop from '../../components/ui/ProfilePhotoCrop.jsx';
import { latestProfileDocuments, PROFILE_DOCUMENTS } from './profileDocuments.js';
import TimeField, { displayShiftTime, normalizeShiftTime } from '../../components/ui/TimeField.jsx';
import '../../styles/employee-profile-setup.scss';

const countries = (() => {
  const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return [...new Set([...letters].flatMap((first) => [...letters].map((last) => names.of(first + last))).filter(Boolean))].sort();
})();

const CURRENCIES = [
  { value: 'SGD', label: 'SGD — Singapore Dollar' },
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GBP', label: 'GBP — British Pound' },
  { value: 'MYR', label: 'MYR — Malaysian Ringgit' },
  { value: 'INR', label: 'INR — Indian Rupee' },
  { value: 'AUD', label: 'AUD — Australian Dollar' },
  { value: 'CAD', label: 'CAD — Canadian Dollar' },
  { value: 'JPY', label: 'JPY — Japanese Yen' },
  { value: 'CNY', label: 'CNY — Chinese Yuan' },
  { value: 'HKD', label: 'HKD — Hong Kong Dollar' },
  { value: 'KRW', label: 'KRW — South Korean Won' },
  { value: 'IDR', label: 'IDR — Indonesian Rupiah' },
  { value: 'PHP', label: 'PHP — Philippine Peso' },
  { value: 'THB', label: 'THB — Thai Baht' },
  { value: 'VND', label: 'VND — Vietnamese Dong' },
  { value: 'AED', label: 'AED — UAE Dirham' },
  { value: 'CHF', label: 'CHF — Swiss Franc' },
  { value: 'NZD', label: 'NZD — New Zealand Dollar' },
];

function formatSalaryInput(raw) {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '');
  if (!cleaned) return '';
  const dotIdx = cleaned.indexOf('.');
  const intPart = (dotIdx === -1 ? cleaned : cleaned.slice(0, dotIdx)).replace(/^0+(?=\d)/, '');
  const decPart = dotIdx === -1 ? null : cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart === null ? formattedInt : `${formattedInt || '0'}.${decPart}`;
}

const STEPS = [
  { key: 'personal', title: 'Personal Details', description: 'Enter the employee’s personal and identity details.', fields: [
    { key: 'full_name', label: 'Full Name', placeholder: 'Enter full name', required: true },
    { key: 'legal_name', label: 'Legal Name', placeholder: 'Enter legal name' },
    { key: 'passport_number', label: 'Passport Number', placeholder: 'Enter passport number' },
    { key: 'profile_passport', label: PROFILE_DOCUMENTS.profile_passport, type: 'attachment' },
    { key: 'gender', label: 'Gender', placeholder: 'Select gender', options: ['Male', 'Female', 'Other'] },
    { key: 'date_of_birth', label: 'Date of Birth', type: 'date' },
    { key: 'nationality', label: 'Nationality', placeholder: 'Select nationality', options: countries },
    { key: 'marital_status', label: 'Marital Status', placeholder: 'Select marital status', options: ['Single', 'Married', 'Divorced', 'Widowed'] },
    { key: 'languages_known', label: 'Languages Known', placeholder: 'Enter languages known' },
    { key: 'residency_status', label: 'Residential Status', placeholder: 'Select residential status', options: ['Citizen', 'Permanent Resident', 'Employment Pass', 'S Pass', 'Work Permit', 'Other'] },
    { key: 'blood_group', label: 'Blood Group', placeholder: 'Select blood group', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    { key: 'profile_residential_status', label: PROFILE_DOCUMENTS.profile_residential_status, type: 'attachment' },
  ] },
  { key: 'address', title: 'Residential Address', description: 'Enter current and previous residential addresses.', fields: [
    { key: 'address_line1', label: 'Current Residential Address', placeholder: 'Enter current residential address' },
    { key: 'current_address_map_link', label: 'Current Address Location Link', type: 'url', placeholder: 'Paste Google Maps or Apple Maps link' },
    { key: 'previous_address', label: 'Previous Residential Address', placeholder: 'Enter previous residential address' },
    { key: 'previous_address_map_link', label: 'Previous Address Location Link', type: 'url', placeholder: 'Paste Google Maps or Apple Maps link' },
  ] },
  { key: 'employment', title: 'Work Details', description: 'Add the employee’s role, compensation, and work arrangements.', fields: [
    { key: 'employee_number', label: 'Employee ID', placeholder: 'Enter employee ID' },
    { key: 'main_department', label: 'Department', placeholder: 'Select department', source: 'departments' },
    { key: 'designation', label: 'Designation', placeholder: 'Enter designation', required: true },
    { key: 'reporting_manager', label: 'Reporting Manager', placeholder: 'Select reporting manager', source: 'managers' },
    { key: 'work_location', label: 'Work Location', placeholder: 'Select work location', source: 'sites' },
    { key: 'employment_type', label: 'Employment Type', placeholder: 'Select employment type', options: ['Full Time', 'Part Time', 'Contract', 'Intern', 'Permanent', 'Fixed-term', 'Temporary'] },
    { key: 'employment_status', label: 'Employment Status', placeholder: 'Select status', options: ['Active', 'Probation', 'On Leave', 'Terminated', 'Blocked'] },
    { key: 'joined_date', label: 'Date of Joining', type: 'date', required: true },
    { key: 'basic_salary', label: 'Salary', type: 'salary', placeholder: 'Enter salary' },
    { key: 'salary_currency', label: 'Currency', placeholder: 'Select currency', options: CURRENCIES },
    { key: 'job_experience', label: 'Job Experience', type: 'digits', placeholder: 'Enter years of experience' },
    { key: 'employee_level', label: 'Employee Level', placeholder: 'Select employee level', options: ['Beginner', 'Junior', 'Mid-Level', 'Senior', 'Lead'] },
    { key: 'shift_start_time', label: 'Shift Start Time', type: 'shift-time' },
    { key: 'shift_end_time', label: 'Shift End Time', type: 'shift-time' },
  ] },
  { key: 'contact', title: 'Contact Details', description: 'Enter primary and secondary contact details.', fields: [
    { key: 'personal_mobile_number', label: 'Primary Mobile Number', type: 'sg-phone', placeholder: 'Enter primary mobile number' },
    { key: 'secondary_mobile_number', label: 'Secondary Mobile Number', type: 'intl-phone', placeholder: 'Enter secondary mobile number' },
    { key: 'work_email', label: 'Primary Email', type: 'email', placeholder: 'Enter primary email' },
    { key: 'personal_email', label: 'Secondary Email', type: 'email', placeholder: 'Enter secondary email' },
    { key: 'primary_contact_name', sectionTitle: 'Emergency Contact', label: 'Contact Name', placeholder: 'Enter full name' },
    { key: 'primary_contact_relationship', label: 'Relationship', placeholder: 'Select relationship', options: ['Spouse', 'Partner', 'Parent', 'Sibling', 'Child', 'Friend', 'Other'] },
    { key: 'primary_contact_phone', label: 'Phone Number', type: 'intl-phone', placeholder: 'Enter phone number' },
    { key: 'primary_contact_email', label: 'Email Address', type: 'email', placeholder: 'Enter emergency contact email' },
    { key: 'primary_contact_address', label: 'Address', placeholder: 'Enter street address and unit' },
    { key: 'primary_contact_country', label: 'Country', placeholder: 'Select country', options: countries },
  ] },
  { key: 'review', title: 'Review', description: 'Check each section before creating the employee profile.' },
];
const DIRECTORY = '/dashboard/employees';
const ALL_FIELDS = STEPS.flatMap((step) => step.fields ?? []).filter(({ type }) => type !== 'attachment');
const ATTACHMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const STEP_ICONS = {
  personal: UserRound,
  address: MapPin,
  employment: BriefcaseBusiness,
  contact: Contact,
  review: ClipboardCheck,
};
const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_EMPLOYEE_PHOTO = '/default-profile/default-user-profile.svg';
function useDefaultPhoto(event) {
  if (event.currentTarget.getAttribute('src') !== DEFAULT_EMPLOYEE_PHOTO) {
    event.currentTarget.src = DEFAULT_EMPLOYEE_PHOTO;
  }
}

function reviewValue(field, value) {
  if (field.type === 'shift-time' && value) return displayShiftTime(value);
  if (field.type === 'date') {
    const date = parseISO(value);
    if (isValid(date)) return format(date, 'd MMM yyyy');
  }
  if (field.type === 'url' && /^https?:\/\//i.test(value)) {
    return <a href={value} target="_blank" rel="noreferrer">View on maps</a>;
  }
  return value || <span className="xp-profile-review-empty">Not provided</span>;
}

function ProfileReview({ form, avatar, path, originState }) {
  const roleLine = [form.designation, form.main_department].filter((value) => value?.trim()).join(' · ');

  return (
    <article className="xp-profile-review" aria-label="Employee profile preview">
      <header className="xp-profile-review-intro">
        <img src={avatar || DEFAULT_EMPLOYEE_PHOTO} onError={useDefaultPhoto} alt="" width={80} height={80} />
        <div>
          <h3>{form.full_name?.trim() || 'Name not provided'}</h3>
          {roleLine && <p>{roleLine}</p>}
        </div>
        {form.employee_number?.trim() && (
          <dl className="xp-profile-review-id">
            <dt>Employee ID</dt>
            <dd>{form.employee_number.trim()}</dd>
          </dl>
        )}
      </header>

      {STEPS.filter(({ fields }) => fields).map(({ key, title, fields }) => {
        const groups = [{ title: '', fields: [] }];
        for (const field of fields) {
          if (field.sectionTitle) groups.push({ title: field.sectionTitle, fields: [] });
          groups.at(-1).fields.push(field);
        }
        return (
          <section key={key} className="xp-profile-review-section" aria-labelledby={`review-${key}-title`}>
            <header>
              <h4 id={`review-${key}-title`}>{title}</h4>
              <Link to={path(key)} state={originState} aria-label={`Edit ${title}`}>Edit <span aria-hidden="true">›</span></Link>
            </header>
            <div className="xp-profile-review-details">
              {groups.map((group) => (
                <div className="xp-profile-review-group" key={group.title}>
                  {group.title && <h5>{group.title}</h5>}
                  <dl>
                    {group.fields.map((field) => (
                      <div key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>{reviewValue(field, form[field.key]?.trim() || '')}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </article>
  );
}

function profileValues(employee, details) {
  const initial = {
    full_name: details.full_name || [employee.firstName, employee.lastName].filter(Boolean).join(' ') || employee.name,
    employee_number: employee.employeeId || employee.id,
    work_email: employee.email,
    personal_mobile_number: employee.phone,
    main_department: employee.department,
    designation: details.designation || details.job_title || employee.role,
    employment_status: details.employment_status || employee.status,
    reporting_manager: employee.manager,
    joined_date: employee.joinedDate,
    work_location: employee.site,
  };
  return Object.fromEntries(ALL_FIELDS.map(({ key, type }) => {
    const raw = String(details[key] ?? initial[key] ?? '').trim();
    const value = raw === '—' ? '' : raw;
    return [key, type === 'date' ? value.slice(0, 10) : value];
  }));
}

function ProfileAttachment({ id, label, pending, saved, onChoose, onUndo }) {
  const pickerRef = useRef(null);
  return (
    <div className="xp-field">
      <label className="xp-label" htmlFor={id}>{label}</label>
      <div className="xp-profile-attachment">
        <span>{pending?.name || saved?.fileName || 'PDF, JPG, PNG, or WebP up to 10 MB'}</span>
        <input id={id} ref={pickerRef} type="file" hidden accept={ATTACHMENT_TYPES.join(',')} onChange={(event) => {
          onChoose(event.target.files?.[0]);
          event.target.value = '';
        }} />
        {pending && <Button variant="ghost" size="sm" aria-label={`Undo ${label}`} onClick={onUndo}>Undo</Button>}
        <Button variant="secondary" size="sm" aria-label={`Choose ${label}`} onClick={() => pickerRef.current?.click()}>
          <Upload size={14} aria-hidden="true" />{pending || saved ? 'Replace' : 'Choose file'}
        </Button>
      </div>
    </div>
  );
}

export default function EmployeeProfileSetupPage() {
  const { id, category } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { showToast, user } = useAuth();
  const canEditProfile = Boolean(user?.isAdmin);
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState({});
  const [documents, setDocuments] = useState({});
  const [pendingDocuments, setPendingDocuments] = useState({});
  const uploadedDocuments = useRef({});
  const [sources, setSources] = useState({});
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedAvatar, setSavedAvatar] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoToCrop, setPhotoToCrop] = useState(null);
  const [draggingPhoto, setDraggingPhoto] = useState(false);
  const [photoPreview, setPhotoPreview] = useState('');
  const photoInputRef = useRef(null);
  const photoButtonRef = useRef(null);
  const uploadedPhotoRef = useRef('');
  const hasSavedDetails = useRef(false);
  const headingRef = useRef(null);
  const stepIndex = STEPS.findIndex((step) => step.key === category);
  const step = STEPS[stepIndex];
  const review = step?.key === 'review';
  const required = step?.fields?.some((field) => field.required);
  const employeePath = `${DIRECTORY}/${encodeURIComponent(id)}`;
  const path = (key) => `${employeePath}/edit/${key}`;
  const originPath = typeof state?.profileOrigin === 'string' ? parsePath(state.profileOrigin) : {};
  const originPage = originPath.pathname?.replace(/\/$/, '');
  const fromNotifications = originPage === '/dashboard/notifications';
  const fromProfile = originPage === employeePath;
  const returnTo = fromNotifications || fromProfile || originPage === DIRECTORY ? state.profileOrigin : DIRECTORY;
  const originState = { profileOrigin: returnTo };
  const originLabel = fromNotifications ? 'Notifications' : fromProfile ? 'Employee profile' : 'Employees';
  const completion = {};
  let completedFields = 0;
  let totalFields = 0;
  for (const { key, fields } of STEPS) {
    if (!fields) continue;
    let completed = fields.filter((field) => {
      if (field.type === 'attachment') return Boolean(pendingDocuments[field.key] || documents[field.key]);
      const value = form[field.key]?.trim() || '';
      return field.type === 'shift-time' ? Boolean(normalizeShiftTime(value)) : Boolean(value);
    }).length;
    const total = fields.length + (key === 'personal' ? 1 : 0);
    if (key === 'personal' && (photo || savedAvatar)) completed += 1;
    completion[key] = Math.round(completed / total * 100);
    completedFields += completed;
    totalFields += total;
  }
  completion.review = Math.round(completedFields / totalFields * 100);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setOriginal(null);
    setDocuments({});
    setPendingDocuments({});
    uploadedDocuments.current = {};
    setLoadError('');
    setSources({});
    setSavedAvatar('');
    setPhoto(null);
    setPhotoToCrop(null);
    setDraggingPhoto(false);
    uploadedPhotoRef.current = '';
    api.get(`/api/v1/hrms/employees/${encodeURIComponent(id)}/edit`, options)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!data?.success || !data.employee) throw new Error(data?.message || 'Employee not found.');
        hasSavedDetails.current = Boolean(data.details?.employee_id);
        const initial = profileValues(data.employee, data.details || {});
        setSavedAvatar(data.details?.avatar || data.employee.avatar || '');
        setOriginal(initial);
        setForm(initial);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.response?.data?.message || error.message || 'Could not load the employee profile.');
      });
    api.get('/api/v1/hrms/private-files', { ...options, params: { employeeId: id } })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setDocuments(Object.fromEntries(latestProfileDocuments(data.files || [], id).map((file) => [file.category, file])));
      }).catch(() => {});
    Promise.allSettled([
      api.get('/api/v1/hrms/departments', options),
      api.get('/api/v1/hrms/departments/form-data', options),
      api.get('/api/v1/hrms/sites', options),
    ]).then(([departments, managers, sites]) => {
      if (controller.signal.aborted) return;
      const names = (result, key, accept = () => true) => result.value?.data?.[key]
        ?.filter(accept).map((item) => item.name).filter(Boolean) || [];
      setSources({
        departments: names(departments, 'departments'),
        managers: names(managers, 'employees', (employee) => employee.id !== id),
        sites: names(sites, 'sites'),
      });
    });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview('');
      return;
    }
    const preview = URL.createObjectURL(photo);
    setPhotoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [photo]);

  useEffect(() => { headingRef.current?.focus(); }, [category, original]);

  function goTo(index) {
    navigate(path(STEPS[index].key), { state: originState });
  }

  function chooseAttachment(key, file) {
    if (!file) return;
    if (!ATTACHMENT_TYPES.includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      showToast('Choose a PDF, JPG, PNG, or WebP file up to 10 MB.', 'error');
      return;
    }
    setPendingDocuments((current) => ({ ...current, [key]: file }));
  }

  function choosePhoto(file) {
    if (!file) return;
    if (!PROFILE_PHOTO_TYPES.includes(file.type) || !file.size || file.size > PROFILE_PHOTO_MAX_BYTES) {
      showToast('Choose a JPG, PNG, or WebP image up to 5 MB.', 'error');
      return;
    }
    setPhotoToCrop(file);
  }

  function dragPhotoOver(event) {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDraggingPhoto(true);
  }

  function dropPhoto(event) {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDraggingPhoto(false);
    const files = event.dataTransfer.files;
    if (files.length > 1) {
      showToast('Drop one profile photo at a time.', 'error');
      return;
    }
    choosePhoto(files[0]);
  }

  function closePhotoCrop() {
    setPhotoToCrop(null);
    photoButtonRef.current?.focus();
  }

  async function submit(event) {
    event.preventDefault();
    if (!review) {
      goTo(stepIndex + 1);
      return;
    }
    const missingIndex = STEPS.findIndex((item) => item.fields?.some((field) => field.required && !form[field.key]?.trim()));
    if (missingIndex !== -1) {
      showToast('Complete the required fields before saving the profile.', 'error');
      goTo(missingIndex);
      return;
    }
    if (saving) return;
    const invalidTimeStep = STEPS.findIndex((item) => item.fields?.some(({ key, type }) =>
      type === 'shift-time' && form[key].trim() && !normalizeShiftTime(form[key])));
    if (invalidTimeStep !== -1) {
      showToast('Enter shift times in HH:MM AM/PM format.', 'error');
      goTo(invalidTimeStep);
      return;
    }
    const saveValue = ({ key, type }) => type === 'shift-time' ? normalizeShiftTime(form[key]) : form[key].trim();
    const roster = Object.fromEntries(ALL_FIELDS
      .filter(({ key }) => form[key] !== original[key])
      .map((field) => [field.key, saveValue(field)]));
    const details = hasSavedDetails.current ? roster : Object.fromEntries(ALL_FIELDS
      .filter(({ key }) => form[key].trim() || key in roster)
      .map((field) => [field.key, saveValue(field)]));
    const hasProfileChanges = Boolean(photo) || Object.keys(details).length > 0;
    const attachments = Object.entries(pendingDocuments).filter(([, file]) => Boolean(file));
    if (!hasProfileChanges && attachments.length === 0) {
      navigate(returnTo, { replace: true });
      return;
    }
    if ('full_name' in roster) {
      const parts = form.full_name.trim().split(/\s+/);
      roster.first_name = parts[0] || '';
      roster.last_name = parts.slice(1).join(' ');
    }
    if ('designation' in roster) {
      roster.job_title = roster.designation;
    }
    setSaving(true);
    try {
      if (photo) {
        if (!uploadedPhotoRef.current) {
          const upload = await uploadFile(photo, 'profile-avatar');
          if (!upload?.success || !upload.url) throw new Error(upload?.message || 'Could not upload the profile photo.');
          uploadedPhotoRef.current = upload.url;
        }
        roster.avatar = uploadedPhotoRef.current;
        details.avatar = uploadedPhotoRef.current;
      }
      if (hasProfileChanges) {
        const { data } = await api.put(`/api/v1/hrms/employees/${encodeURIComponent(id)}`, { ...roster, details });
        if (!data?.success) throw new Error(data?.message || 'Could not save the employee profile.');
        setOriginal(form);
        hasSavedDetails.current = true;
        if (photo) {
          setSavedAvatar(uploadedPhotoRef.current);
          setPhoto(null);
        }
      }
      for (const [category, file] of attachments) {
        if (uploadedDocuments.current[category] === file) continue;
        const body = new FormData();
        body.append('file', file);
        body.append('category', category);
        body.append('ownerEmployeeId', id);
        const { data } = await api.post('/api/v1/hrms/private-files/upload', body, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (!data?.success || !data.file?.id) throw new Error(data?.message || `Could not upload ${PROFILE_DOCUMENTS[category]}.`);
        uploadedDocuments.current[category] = file;
        setDocuments((current) => ({ ...current, [category]: data.file }));
      }
      showToast('Employee profile saved.', 'success');
      navigate(returnTo, { replace: true });
    } catch (error) {
      showToast(error.response?.data?.message || error.message || 'Could not save the employee profile.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!step) return <Navigate to={path(STEPS[0].key)} state={originState} replace />;
  if (user && !canEditProfile) {
    return (
      <div className="xp-profile-setup" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="xp-card" style={{ maxWidth: 460, padding: 28, textAlign: 'center', borderRadius: 25, border: '1px solid #e3e9f4' }}>
          <h2 style={{ margin: '0 0 8px', color: '#16243c' }}>Administrator Access Required</h2>
          <p className="xp-muted" style={{ margin: '0 0 18px', fontSize: 14 }}>
            Only company Administrators can edit or review master employee setup records.
          </p>
          <Link to={returnTo} className="xp-btn xp-btn--primary">Back to Profile</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="xp-profile-setup">
      <aside className="xp-profile-stepper" aria-label="Profile setup">
        <Link className="xp-profile-employee-link" to={returnTo}>‹ {originLabel}</Link>
        <div className="xp-profile-progress">
          <h2>Profile setup</h2>
          <p>{original ? `${completion.review}% profile complete` : 'Profile completion'}</p>
          <div className="xp-profile-progress-track" aria-hidden="true">
            {STEPS.filter(({ fields }) => fields).map(({ key }) => (
              <span key={key} style={{ '--step-completion': `${completion[key]}%` }} />
            ))}
          </div>
        </div>
        <nav aria-label="Profile setup steps">
          {STEPS.map(({ key, title }, index) => {
            const Icon = STEP_ICONS[key];
            return (
              <Link key={key} to={path(key)} state={originState} aria-current={index === stepIndex ? 'step' : undefined}
                aria-label={original ? `${title}, ${completion[key]}% complete` : title}>
                <span className="xp-profile-step-icon"><Icon size={17} aria-hidden="true" /></span>
                <span className="xp-profile-step-title">{title}</span>
                <span className="xp-profile-step-percent">{original ? `${completion[key]}%` : '—'}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="xp-profile-content">
        <nav className="xp-profile-breadcrumbs" aria-label="Breadcrumb">
          {!fromNotifications && <><span>Organization</span><span aria-hidden="true">/</span></>}
          {fromProfile && <><Link to={DIRECTORY}>Employees</Link><span aria-hidden="true">/</span></>}
          <Link to={returnTo}>{fromProfile ? form.full_name || originLabel : originLabel}</Link><span aria-hidden="true">/</span>
          <span aria-current="page">Setup Profile</span>
        </nav>
        <header className="xp-profile-heading">
          <h1>Set up employee profile</h1>
          <p>Enter the employee’s details to create their profile.</p>
        </header>

        <form className="xp-profile-card" onSubmit={submit} aria-labelledby="employee-profile-step">
          <div className="xp-profile-card-heading">
            <h2 id="employee-profile-step" ref={headingRef} tabIndex={-1}>{review ? 'Review profile' : step.title}</h2>
            <div>
              <p>{step.description}</p>
            </div>
          </div>
          {loadError ? <p role="alert">{loadError}</p> : !original ? (
            <div role="status" aria-label="Loading employee profile"><span className="xp-spinner" /></div>
          ) : review ? (
            <ProfileReview form={{
              ...form,
              ...Object.fromEntries(Object.keys(PROFILE_DOCUMENTS).map((key) =>
                [key, pendingDocuments[key]?.name || documents[key]?.fileName || ''])),
            }} avatar={photoPreview || savedAvatar} path={path} originState={originState} />
          ) : (
            <div className="xp-profile-fields xp-profile-form-fields">
              {step.key === 'personal' && (
                <section className="xp-profile-photo" aria-labelledby="employee-profile-photo-heading"
                  data-dragging={draggingPhoto || undefined}
                  onDragEnter={dragPhotoOver} onDragOver={dragPhotoOver}
                  onDragLeave={(event) => {
                    if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) {
                      setDraggingPhoto(false);
                    }
                  }}
                  onDrop={dropPhoto}>
                  <img className="xp-profile-photo-avatar" width={68} height={68}
                    src={photoPreview || savedAvatar || DEFAULT_EMPLOYEE_PHOTO} alt="" draggable={false}
                    onError={useDefaultPhoto} />
                  <div className="xp-profile-photo-info">
                    <h3 id="employee-profile-photo-heading">Profile photo</h3>
                    <p id="employee-profile-photo-hint">
                      {draggingPhoto ? 'Drop to adjust photo' : photo?.name || 'Drop a JPG, PNG, or WebP here, up to 5 MB.'}
                    </p>
                  </div>
                  <input ref={photoInputRef} type="file" hidden aria-label="Profile photo"
                    accept={PROFILE_PHOTO_TYPES.join(',')} onChange={(event) => {
                      choosePhoto(event.target.files?.[0]);
                      event.target.value = '';
                    }} />
                  <div className="xp-profile-photo-actions">
                    {photo && <Button variant="ghost" size="sm" onClick={() => setPhoto(null)}>Undo</Button>}
                    <Button ref={photoButtonRef} className="xp-btn--pill xp-profile-upload-btn" onClick={() => photoInputRef.current?.click()}
                      aria-describedby="employee-profile-photo-hint">
                      <Upload size={15} aria-hidden="true" />{photo || savedAvatar ? 'Change photo' : 'Upload photo'}
                    </Button>
                  </div>
                </section>
              )}
              {step.fields.map((field) => {
                const value = form[field.key] ?? '';
                const options = field.options || sources[field.source] || (field.source ? [] : null);
                const props = {
                  id: `profile-${field.key}`,
                  label: field.label,
                  required: field.required,
                  value,
                  onChange: (event) => setForm((current) => ({ ...current, [field.key]: event.target.value })),
                };
                let control;
                if (field.type === 'attachment') {
                  control = <ProfileAttachment id={props.id} label={field.label}
                    pending={pendingDocuments[field.key]} saved={documents[field.key]}
                    onChoose={(file) => chooseAttachment(field.key, file)}
                    onUndo={() => setPendingDocuments((current) => ({ ...current, [field.key]: null }))} />;
                } else if (options) {
                  const hasValue = options.some((opt) => (typeof opt === 'string' ? opt : opt.value) === value);
                  const choices = value && !hasValue ? [...options, value] : options;
                  control = <Select {...props}
                    options={[{ value: '', label: field.placeholder, disabled: field.required }, ...choices]} />;
                } else if (field.type === 'digits') {
                  control = <Input {...props} type="text" inputMode="numeric" placeholder={field.placeholder}
                    value={String(value || '').replace(/\D/g, '')}
                    onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value.replace(/\D/g, '') }))} />;
                } else if (field.type === 'shift-time') {
                  control = <TimeField id={props.id} label={props.label} required={props.required}
                    value={value} onChange={(val) => setForm((current) => ({ ...current, [field.key]: val }))} />;
                } else if (field.type === 'salary') {
                  control = <Input {...props} type="text" inputMode="decimal" placeholder={field.placeholder}
                    value={formatSalaryInput(value)}
                    onChange={(event) => setForm((current) => ({ ...current, [field.key]: formatSalaryInput(event.target.value) }))} />;
                } else if (field.type === 'sg-phone') {
                  control = <SingaporePhoneInput id={props.id} label={props.label} required={props.required}
                    placeholder={field.placeholder} value={value} onValueChange={(val) => setForm((current) => ({ ...current, [field.key]: val }))} />;
                } else if (field.type === 'intl-phone') {
                  control = <InternationalPhoneInput id={props.id} label={props.label} required={props.required}
                    placeholder={field.placeholder} value={value}
                    onValueChange={(val) => setForm((current) => ({ ...current, [field.key]: val }))} />;
                } else {
                  control = <Input {...props} type={field.type} placeholder={field.placeholder}
                    min={field.min} step={field.step}
                    className={field.type === 'date' && !value ? 'xp-profile-date-empty' : undefined} />;
                }
                return (
                  <React.Fragment key={field.key}>
                    {field.sectionTitle && (
                      <div className="xp-profile-subsection">
                        <h3>{field.sectionTitle}</h3>
                      </div>
                    )}
                    {control}
                  </React.Fragment>
                );
              })}
            </div>
          )}
          <div className="xp-profile-actions">
            {stepIndex > 0 && <Button variant="secondary" onClick={() => goTo(stepIndex - 1)} disabled={saving}>‹ Back</Button>}
            <Button type="submit" disabled={!original} loading={saving}>
              {review ? 'Update Profile' : 'Continue'}
            </Button>
          </div>
        </form>
        {required && (
          <p className="xp-profile-required-note">
            <span className="xp-req">*</span> Required fields
          </p>
        )}
      </main>
      {photoToCrop && (
        <ProfilePhotoCrop file={photoToCrop} onCancel={closePhotoCrop} onApply={(file) => {
          uploadedPhotoRef.current = '';
          setPhoto(file);
          closePhotoCrop();
        }} />
      )}
    </div>
  );
}
