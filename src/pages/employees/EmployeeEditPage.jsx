import React, { useEffect, useState } from 'react';
import { createPath, Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Input, Select } from '../../components/ui/UIKit.jsx';

const CATEGORIES = [
  { key: 'personal', label: 'Personal', fields: [
    { key: 'first_name', label: 'First Name' },
    { key: 'last_name', label: 'Last Name' },
    { key: 'display_name', label: 'Display Name' },
    { key: 'legal_name', label: 'Legal Name (Official)' },
    { key: 'preferred_name', label: 'Preferred Name' },
    { key: 'date_of_birth', label: 'Date of Birth', type: 'date' },
    { key: 'gender', label: 'Gender', options: ['', 'Male', 'Female', 'Other'] },
    { key: 'nationality', label: 'Nationality' },
    { key: 'marital_status', label: 'Marital Status', options: ['', 'Single', 'Married', 'Divorced', 'Widowed'] },
    { key: 'residency_status', label: 'Residential Status', options: ['', 'Singapore Citizen', 'Singapore PR', 'Foreign Employee'] },
  ]},
  { key: 'employment', label: 'Employment', fields: [
    { key: 'employee_number', label: 'Employee Number' },
    { key: 'job_title', label: 'Job Title' },
    { key: 'designation', label: 'Designation' },
    { key: 'main_department', label: 'Department' },
    { key: 'reporting_manager', label: 'Reporting Manager' },
    { key: 'employment_type', label: 'Employment Type', options: ['', 'Full-Time', 'Part-Time', 'Contract', 'Intern'] },
    { key: 'joined_date', label: 'Joined Date', type: 'date' },
    { key: 'work_location', label: 'Work Location' },
  ]},
  { key: 'contact', label: 'Contact', fields: [
    { key: 'work_email', label: 'Work Email', type: 'email' },
    { key: 'work_phone', label: 'Work Phone' },
    { key: 'personal_email', label: 'Personal Email', type: 'email' },
    { key: 'personal_mobile_number', label: 'Personal Mobile' },
    { key: 'address_line1', label: 'Address Line 1' },
    { key: 'city', label: 'City' },
    { key: 'postal_code', label: 'Postal Code' },
    { key: 'country_of_residence', label: 'Country' },
  ]},
  { key: 'identity', label: 'Identity & Passes', fields: [
    { key: 'identity_doc_type', label: 'ID Type', options: ['', 'NRIC', 'FIN', 'Passport', 'Driver License'] },
    { key: 'identity_doc_number', label: 'ID Number' },
    { key: 'identity_doc_expiry_date', label: 'ID Expiry Date', type: 'date' },
    { key: 'passport_number', label: 'Passport Number' },
    { key: 'passport_expiry_date', label: 'Passport Expiry', type: 'date' },
    { key: 'work_pass_type', label: 'Work Pass Type' },
    { key: 'work_pass_number', label: 'Work Pass Number' },
    { key: 'work_pass_expiry_date', label: 'Work Pass Expiry', type: 'date' },
  ]},
  { key: 'compensation', label: 'Compensation', fields: [
    { key: 'salary_structure', label: 'Salary Structure' },
    { key: 'basic_salary', label: 'Basic Salary (SGD)' },
    { key: 'pay_frequency', label: 'Pay Frequency', options: ['', 'Monthly', 'Bi-Weekly', 'Weekly'] },
    { key: 'bank_name', label: 'Bank Name' },
    { key: 'account_holder_name', label: 'Account Holder' },
    { key: 'bank_account_number', label: 'Account Number' },
    { key: 'swift_bic_code', label: 'SWIFT / BIC' },
  ]},
  { key: 'emergency', label: 'Emergency', fields: [
    { key: 'primary_contact_name', label: 'Contact Name' },
    { key: 'primary_contact_relationship', label: 'Relationship' },
    { key: 'primary_contact_phone', label: 'Contact Phone' },
    { key: 'primary_contact_email', label: 'Contact Email', type: 'email' },
    { key: 'blood_group', label: 'Blood Group' },
    { key: 'known_allergies', label: 'Known Allergies' },
  ]},
];

export default function EmployeeEditPage() {
  const { id, category = 'personal' } = useParams();
  const navigate = useNavigate();
  const profileOrigin = createPath(useLocation());
  const { showToast } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get(`/api/v1/hrms/employees/${id}/edit`).then((res) => {
      if (res.data?.success) {
        setEmployee(res.data.employee);
        setForm({
          first_name: res.data.employee.firstName || '',
          last_name: res.data.employee.lastName || '',
          work_email: res.data.employee.email || '',
          main_department: res.data.employee.department || '',
          designation: res.data.employee.role || '',
          ...(res.data.details || {}),
        });
      }
    }).finally(() => setLoading(false));
  }, [id]);

  const activeCat = CATEGORIES.find((c) => c.key === category) || CATEGORIES[0];

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put(`/api/v1/hrms/employees/${id}`, { ...form, details: form });
      if (!res.data?.success) return showToast(res.data?.message || 'Save failed.', 'error');
      showToast('Employee profile saved.', 'success');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>;

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <Link to="/dashboard/employees" className="xp-auth-link xp-row" style={{ marginBottom: 6 }}>
            <ArrowLeft size={15} /> Back to Employees
          </Link>
          <h1>Edit {employee?.name || id}</h1>
          <p>{id} · {employee?.role || 'Employee'}</p>
        </div>
        <Button onClick={handleSave} loading={saving}><Save size={15} /> Save Changes</Button>
      </div>

      <div className="xp-tabs">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            className={`xp-tab ${activeCat.key === c.key ? 'xp-tab--active' : ''}`}
            onClick={() => navigate(`/dashboard/employees/${id}/edit/${c.key}`, { state: { profileOrigin } })}
          >
            {c.label}
          </button>
        ))}
      </div>

      <Card title={activeCat.label}>
        <form onSubmit={handleSave} className="xp-grid-2">
          {activeCat.fields.map((f) => {
            const isSg = (form.country_of_residence || '').trim().toLowerCase() === 'singapore';
            const isCityInSg = f.key === 'city' && isSg;
            const fieldLabel = isCityInSg ? 'Area / Estate (Optional)' : f.label;
            const fieldPlaceholder = isCityInSg ? 'e.g. Woodlands, Tampines, Kaki Bukit' : undefined;
            const fieldHint = isCityInSg ? 'Singapore is a city-state (no city required).' : undefined;

            return f.options ? (
              <Select
                key={f.key}
                id={f.key}
                label={fieldLabel}
                value={form[f.key] || ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                options={f.options}
              />
            ) : (
              <Input
                key={f.key}
                id={f.key}
                label={fieldLabel}
                placeholder={fieldPlaceholder}
                hint={fieldHint}
                type={f.type || 'text'}
                value={form[f.key] || ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            );
          })}
        </form>
      </Card>
    </div>
  );
}
