import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, CheckCircle2, AlertTriangle, Check } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Input, Select, Badge, SingaporePhoneInput } from '../../components/ui/UIKit.jsx';

const STEPS = [
  'Residency & Identity',
  'Personal & Emergency',
  'Employment',
  'Salary & Statutory',
  'Bank & Policies',
  'Project (Optional)',
  'Review & Activate',
];

export default function EmployeeOnboardingWizard() {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const [step, setStep] = useState(0);
  const [employeeId, setEmployeeId] = useState(null);
  const [idemKey] = useState(() => `onb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [departments, setDepartments] = useState([]);
  const [saving, setSaving] = useState(false);
  const [decision, setDecision] = useState(null);
  const [validation, setValidation] = useState(null);

  const [data, setData] = useState({
    residency_status: 'Singapore Citizen',
    first_name: '',
    last_name: '',
    date_of_birth: '',
    nationality: 'Singapore',
    identity_doc_number: '',
    pr_effective_date: '',
    cpf_arrangement: 'FULL',
    passport_number: '',
    passport_issue_date: '',
    passport_expiry_date: '',
    work_pass_type: '',
    work_pass_issue_date: '',
    work_pass_expiry_date: '',
    levy_liable: false,
    levy_amount_sgd: '',
    gender: '',
    marital_status: '',
    personal_mobile_number: '',
    work_email: '',
    personal_email: '',
    address_line1: '',
    postal_code: '',
    primary_contact_name: '',
    primary_contact_relationship: '',
    primary_contact_phone: '',
    main_department: '',
    designation: '',
    employment_type: 'Permanent',
    joined_date: new Date().toISOString().slice(0, 10),
    contract_start_date: '',
    contract_end_date: '',
    notice_period: '1 month',
    reporting_manager: '',
    work_location: 'Headquarters',
    salary_structure: 'Monthly',
    basic_salary: '',
    pay_frequency: 'Monthly',
    salary_effective_date: new Date().toISOString().slice(0, 10),
    payment_method: 'Bank Transfer',
    bank_name: '',
    account_holder_name: '',
    bank_account_number: '',
    shift_schedule: 'Mon–Fri 09:00–18:00',
    leave_policy: 'Standard',
  });

  const [project, setProject] = useState({ clientName: '', projectCode: '', allocationPct: '100', billingRate: '' });

  useEffect(() => {
    api.get('/api/v1/hrms/departments').then((r) => setDepartments(r.data?.departments || [])).catch(() => {});
  }, []);

  useEffect(() => {
    api.post('/api/v1/hrms/frs/residency/evaluate', data).then((r) => {
      if (r.data?.decision) setDecision(r.data.decision);
    }).catch(() => {});
  }, [data.residency_status, data.date_of_birth, data.pr_effective_date, data.work_pass_type, data.levy_liable, data.levy_amount_sgd]);

  const set = (k, v) => setData((prev) => ({ ...prev, [k]: v }));

  const saveDraft = async () => {
    setSaving(true);
    try {
      const res = await api.post('/api/v1/hrms/frs/onboarding/draft', {
        employeeId,
        idempotencyKey: idemKey,
        data,
        projectAllocation: project.projectCode ? project : undefined,
      });
      if (res.data?.success) {
        setEmployeeId(res.data.employeeId);
        showToast(`Draft saved (${res.data.employeeId}).`, 'success');
      } else {
        showToast(res.data?.message || 'Failed to save draft.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const runValidation = async () => {
    const res = await api.post('/api/v1/hrms/frs/onboarding/validate', data);
    setValidation(res.data);
  };

  const activate = async () => {
    setSaving(true);
    try {
      const res = await api.post('/api/v1/hrms/frs/onboarding/activate', {
        employeeId,
        idempotencyKey: idemKey,
        data,
        projectAllocation: project.projectCode ? project : undefined,
      });
      if (!res.data?.success) {
        setValidation({ valid: false, errors: res.data?.errors || [], warnings: res.data?.warnings || [] });
        showToast(res.data?.message || 'Activation blocked — check missing fields.', 'error');
        return;
      }
      showToast(`Employee ${res.data.employeeId} is now ${res.data.onboardingState.toUpperCase()}!`, 'success');
      navigate('/dashboard/employees');
    } finally {
      setSaving(false);
    }
  };

  const isCitizen = data.residency_status === 'Singapore Citizen';
  const isPr = data.residency_status === 'Singapore PR';
  const isForeign = data.residency_status === 'Foreign Employee';

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <Link to="/dashboard/employees" className="xp-auth-link xp-row" style={{ marginBottom: 6 }}>
            <ArrowLeft size={15} /> Back to Employees
          </Link>
          <h1>Guided Employee Onboarding (SG FRS v1.0)</h1>
          <p>
            {employeeId ? `Editing draft ${employeeId}` : 'Residency-first onboarding driving CPF, levy, attendance, and payroll.'}
          </p>
        </div>
        <Button variant="secondary" onClick={saveDraft} loading={saving}><Save size={15} /> Save Draft</Button>
      </div>

      <div className="xp-tabs">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            className={`xp-tab ${step === idx ? 'xp-tab--active' : ''}`}
            onClick={() => {
              setStep(idx);
              if (idx === STEPS.length - 1) runValidation();
            }}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {decision && (
        <div className="xp-card" style={{ background: '#eff6ff', borderColor: '#bfdbfe', padding: 14 }}>
          <div className="xp-row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <Badge tone="primary">FR-01 Decision: {decision.residencyStatus || 'Pending'}</Badge>
            <Badge tone={decision.cpfEnabled ? 'success' : 'neutral'}>CPF: {decision.cpfEnabled ? 'ENABLED' : 'DISABLED'}</Badge>
            <Badge tone={decision.levyApplicable ? 'warning' : 'neutral'}>Levy: {decision.levyApplicable ? `SGD ${decision.levyAmountSgd ?? 'TBD'}` : 'N/A'}</Badge>
            {decision.age != null && <Badge tone="neutral">Age: {decision.age}</Badge>}
            {isPr && decision.prContributionYear != null && <Badge tone="primary">PR Year: {decision.prContributionYear}</Badge>}
          </div>
        </div>
      )}

      <Card title={`Step ${step + 1}: ${STEPS[step]}`}>
        {step === 0 && (
          <div className="xp-grid-2">
            <Select label="Residency Status" required value={data.residency_status} onChange={(e) => set('residency_status', e.target.value)} options={['Singapore Citizen', 'Singapore PR', 'Foreign Employee']} />
            <Input label="Nationality" required value={data.nationality} onChange={(e) => set('nationality', e.target.value)} />
            <Input label="First Name (Legal)" required value={data.first_name} onChange={(e) => set('first_name', e.target.value)} />
            <Input label="Last Name (Legal)" value={data.last_name} onChange={(e) => set('last_name', e.target.value)} />
            <Input type="date" label="Date of Birth" required value={data.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
            <Input label={isForeign ? 'FIN / Identity Number' : 'NRIC Number'} required value={data.identity_doc_number} onChange={(e) => set('identity_doc_number', e.target.value.toUpperCase())} placeholder={isForeign ? 'G1234567X' : 'S1234567A'} />

            {isPr && (
              <>
                <Input type="date" label="PR Effective Date" required value={data.pr_effective_date} onChange={(e) => set('pr_effective_date', e.target.value)} />
                <Select label="CPF Arrangement" value={data.cpf_arrangement} onChange={(e) => set('cpf_arrangement', e.target.value)} options={['FULL', 'GRADUATED']} />
              </>
            )}
            {isForeign && (
              <>
                <Select label="Work Pass Type" required value={data.work_pass_type} onChange={(e) => set('work_pass_type', e.target.value)} options={['', 'EP', 'S Pass', 'Work Permit', 'DP', 'LTVP', 'Other']} />
                <Input label="Passport Number" value={data.passport_number} onChange={(e) => set('passport_number', e.target.value.toUpperCase())} />
                <Input type="date" label="Work Pass Issue Date" value={data.work_pass_issue_date} onChange={(e) => set('work_pass_issue_date', e.target.value)} />
                <Input type="date" label="Work Pass Expiry Date" value={data.work_pass_expiry_date} onChange={(e) => set('work_pass_expiry_date', e.target.value)} />
                <label className="xp-row" style={{ cursor: 'pointer', alignItems: 'center' }}>
                  <input type="checkbox" checked={data.levy_liable} onChange={(e) => set('levy_liable', e.target.checked)} />
                  <span>Subject to Foreign Worker Levy (EP generally exempt)</span>
                </label>
                {data.levy_liable && (
                  <Input type="number" step="0.01" label="Monthly Levy Amount (SGD)" required value={data.levy_amount_sgd} onChange={(e) => set('levy_amount_sgd', e.target.value)} />
                )}
              </>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="xp-grid-2">
            <SingaporePhoneInput label="Mobile number" required value={data.personal_mobile_number}
              onValueChange={(phone) => set('personal_mobile_number', phone)} />
            <Input type="email" label="Work Email" value={data.work_email} onChange={(e) => set('work_email', e.target.value)} />
            <Input type="email" label="Personal Email" value={data.personal_email} onChange={(e) => set('personal_email', e.target.value)} />
            <Select label="Gender" value={data.gender} onChange={(e) => set('gender', e.target.value)} options={['', 'Male', 'Female', 'Other']} />
            <Input label="Address Line 1" value={data.address_line1} onChange={(e) => set('address_line1', e.target.value)} />
            <Input label="Postal Code" value={data.postal_code} onChange={(e) => set('postal_code', e.target.value)} />
            <Input label="Emergency Contact Name" required value={data.primary_contact_name} onChange={(e) => set('primary_contact_name', e.target.value)} />
            <Input label="Relationship" value={data.primary_contact_relationship} onChange={(e) => set('primary_contact_relationship', e.target.value)} />
            <Input label="Emergency Contact Phone" required value={data.primary_contact_phone} onChange={(e) => set('primary_contact_phone', e.target.value)} />
          </div>
        )}

        {step === 2 && (
          <div className="xp-grid-2">
            <Select label="Department" required value={data.main_department} onChange={(e) => set('main_department', e.target.value)} options={[{ value: '', label: 'Select department...' }, ...departments.map((d) => ({ value: d.name, label: d.name }))]} />
            <Input label="Designation" required value={data.designation} onChange={(e) => set('designation', e.target.value)} />
            <Select label="Employment Type" required value={data.employment_type} onChange={(e) => set('employment_type', e.target.value)} options={['Permanent', 'Fixed-term', 'Temporary', 'Part-time']} />
            <Input type="date" label="Joining Date (future = Scheduled)" required value={data.joined_date} onChange={(e) => set('joined_date', e.target.value)} />
            {data.employment_type === 'Fixed-term' && (
              <>
                <Input type="date" label="Contract Start Date" value={data.contract_start_date} onChange={(e) => set('contract_start_date', e.target.value)} />
                <Input type="date" label="Contract End Date" required value={data.contract_end_date} onChange={(e) => set('contract_end_date', e.target.value)} />
              </>
            )}
            <Input label="Notice Period" value={data.notice_period} onChange={(e) => set('notice_period', e.target.value)} />
            <Input label="Work Location" value={data.work_location} onChange={(e) => set('work_location', e.target.value)} />
          </div>
        )}

        {step === 3 && (
          <div className="xp-grid-2">
            <Select label="Salary Type" value={data.salary_structure} onChange={(e) => set('salary_structure', e.target.value)} options={['Monthly', 'Daily', 'Hourly']} />
            <Input type="number" step="0.01" label="Basic Rate (SGD)" required value={data.basic_salary} onChange={(e) => set('basic_salary', e.target.value)} />
            <Select label="Payment Frequency" required value={data.pay_frequency} onChange={(e) => set('pay_frequency', e.target.value)} options={['Monthly', 'Bi-Weekly', 'Weekly']} />
            <Input type="date" label="Salary Effective Date" required value={data.salary_effective_date} onChange={(e) => set('salary_effective_date', e.target.value)} />
          </div>
        )}

        {step === 4 && (
          <div className="xp-grid-2">
            <Select label="Payment Method" required value={data.payment_method} onChange={(e) => set('payment_method', e.target.value)} options={['Bank Transfer', 'Cheque', 'Cash']} />
            <Input label="Bank Name" value={data.bank_name} onChange={(e) => set('bank_name', e.target.value)} />
            <Input label="Account Holder Name" value={data.account_holder_name} onChange={(e) => set('account_holder_name', e.target.value)} />
            <Input label="Bank Account Number (leading zeros preserved)" value={data.bank_account_number} onChange={(e) => set('bank_account_number', e.target.value)} />
            <Input label="Shift Schedule" value={data.shift_schedule} onChange={(e) => set('shift_schedule', e.target.value)} />
            <Input label="Leave Policy" value={data.leave_policy} onChange={(e) => set('leave_policy', e.target.value)} />
          </div>
        )}

        {step === 5 && (
          <div className="xp-stack">
            <p className="xp-muted" style={{ margin: 0 }}>Optional (AC-08): Employees can be activated without a project and assigned later.</p>
            <div className="xp-grid-2">
              <Input label="Client Name" value={project.clientName} onChange={(e) => setProject({ ...project, clientName: e.target.value })} />
              <Input label="Project Code" value={project.projectCode} onChange={(e) => setProject({ ...project, projectCode: e.target.value })} />
              <Input type="number" label="Allocation %" value={project.allocationPct} onChange={(e) => setProject({ ...project, allocationPct: e.target.value })} />
              <Input type="number" step="0.01" label="Billing Rate (SGD)" value={project.billingRate} onChange={(e) => setProject({ ...project, billingRate: e.target.value })} />
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="xp-stack">
            <Button variant="secondary" size="sm" onClick={runValidation} style={{ width: 'fit-content' }}>Re-run Validation</Button>
            {validation?.errors?.length > 0 && (
              <div className="xp-auth-alert">
                <strong>Activation Blocked — Fix these required fields:</strong>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  {validation.errors.map((e, i) => <li key={i}><strong>{e.field}:</strong> {e.message}</li>)}
                </ul>
              </div>
            )}
            {validation?.warnings?.length > 0 && (
              <div className="xp-auth-alert xp-auth-alert--info">
                <strong className="xp-row"><AlertTriangle size={15} /> Compliance Warnings (non-blocking):</strong>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  {validation.warnings.map((w, i) => <li key={i}><strong>{w.field}:</strong> {w.message}</li>)}
                </ul>
              </div>
            )}
            {validation?.valid && (
              <div className="xp-auth-alert xp-auth-alert--success">
                <strong className="xp-row"><Check size={16} /> Ready to activate!</strong> All mandatory FRS v1.0 fields passed validation.
              </div>
            )}
            <div className="xp-card" style={{ background: '#f9fafb', fontSize: 13 }}>
              <strong>Summary:</strong> {data.first_name} {data.last_name} · {data.residency_status} · {data.main_department || 'No Dept'} · {data.employment_type} · SGD {data.basic_salary || '0'}
            </div>
          </div>
        )}

        <div className="xp-row-between" style={{ marginTop: 24 }}>
          <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => {
              const next = step + 1;
              setStep(next);
              if (next === STEPS.length - 1) runValidation();
            }}>
              Next Step
            </Button>
          ) : (
            <Button onClick={activate} loading={saving}><CheckCircle2 size={16} /> Approve & Activate Employee</Button>
          )}
        </div>
      </Card>
    </div>
  );
}
