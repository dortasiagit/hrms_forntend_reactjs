import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Upload } from 'lucide-react';
import { api, uploadFile } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, Select } from '../../components/ui/UIKit.jsx';

const STEPS = [
  { key: 'company_details', label: 'Company Details' },
  { key: 'personal_details', label: 'Personal Details' },
  { key: 'employees', label: 'Team Size' },
  { key: 'social_media', label: 'Social Links' },
  { key: 'profile_pictures', label: 'Logo & Avatar' },
  { key: 'terms', label: 'Terms & Conditions' },
];

export default function SetupAccountPage() {
  const navigate = useNavigate();
  const { hydrate, showToast, logout } = useAuth();
  const [stepIdx, setStepIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  const [company, setCompany] = useState({ name: '', legalName: '', sector: 'Technology', mobile: '', foundedDate: '' });
  const [personal, setPersonal] = useState({ firstName: '', lastName: '', designation: '', nationality: 'Singapore', mobile: '', dateOfBirth: '', gender: 'Prefer not to say' });
  const [employeeCount, setEmployeeCount] = useState('10');
  const [links, setLinks] = useState({ linkedin: '', x: '', instagram: '', facebook: '', youtube: '' });
  const [logoUrl, setLogoUrl] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    api.get('/api/v1/hrms/onboarding/state').then((res) => {
      const d = res.data;
      if (!d?.success) return;
      if (d.company) {
        setCompany({
          name: d.company.name || '',
          legalName: d.company.legalName || '',
          sector: d.company.sector || 'Technology',
          mobile: d.company.mobile || '',
          foundedDate: d.company.foundedDate ? String(d.company.foundedDate).slice(0, 10) : '',
        });
        if (d.company.employeeCount != null) setEmployeeCount(String(d.company.employeeCount));
        if (d.company.logoUrl) setLogoUrl(d.company.logoUrl);
      }
      if (d.profile) {
        setPersonal({
          firstName: d.profile.firstName || '',
          lastName: d.profile.lastName || '',
          designation: d.profile.designation || '',
          nationality: d.profile.nationality || 'Singapore',
          mobile: d.profile.mobile || '',
          dateOfBirth: d.profile.dateOfBirth ? String(d.profile.dateOfBirth).slice(0, 10) : '',
          gender: d.profile.gender || 'Prefer not to say',
        });
        if (d.profile.avatarUrl) setAvatarUrl(d.profile.avatarUrl);
      }
      if (Array.isArray(d.socialLinks) && d.socialLinks.length > 0) {
        const nextLinks = { linkedin: '', x: '', instagram: '', facebook: '', youtube: '' };
        d.socialLinks.forEach((l) => { if (l.platform in nextLinks) nextLinks[l.platform] = l.profileUrl || ''; });
        setLinks(nextLinks);
      }
      const idx = STEPS.findIndex((s) => s.key === d.currentStep);
      if (idx >= 0) setStepIdx(idx);
    }).catch(() => {});
  }, []);

  const handleUpload = async (file, scope, setter) => {
    if (!file) return;
    try {
      const res = await uploadFile(file, scope);
      if (res?.success && res?.url) {
        setter(res.url);
        showToast('Uploaded successfully.', 'success');
      } else {
        showToast(res?.message || 'Upload failed.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Upload failed.', 'error');
    }
  };

  const nextStep = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let res;
      if (stepIdx === 0) {
        res = await api.post('/api/v1/hrms/onboarding/company', company);
      } else if (stepIdx === 1) {
        res = await api.post('/api/v1/hrms/onboarding/personal-details', personal);
      } else if (stepIdx === 2) {
        res = await api.post('/api/v1/hrms/onboarding/employees', { employeeCount });
      } else if (stepIdx === 3) {
        const arr = Object.entries(links)
          .filter(([, url]) => url.trim())
          .map(([platform, profileUrl]) => ({ platform, profileUrl }));
        res = await api.post('/api/v1/hrms/onboarding/social-links', { links: arr });
      } else if (stepIdx === 4) {
        res = await api.post('/api/v1/hrms/onboarding/profile-pictures', { companyLogoUrl: logoUrl, avatarUrl });
      } else if (stepIdx === 5) {
        if (!accepted) return showToast('Please accept the Terms & Conditions.', 'warning');
        res = await api.post('/api/v1/hrms/onboarding/complete', {});
        if (!res.data?.success) return showToast(res.data?.message || 'Could not complete setup.', 'error');
        await hydrate();
        showToast('Setup complete! Welcome to Xentra People.', 'success');
        navigate('/dashboard');
        return;
      }

      if (res && !res.data?.success) {
        showToast(res.data?.message || 'Could not save this step.', 'error');
        return;
      }
      setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to save. Check backend terminal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="xp-setup-shell">
      <aside className="xp-setup-side">
        <div className="xp-sidebar-brand">
          <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra" />
          <span>Xentra People</span>
        </div>
        <div className="xp-setup-steps">
          {STEPS.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`xp-setup-step ${idx === stepIdx ? 'xp-setup-step--active' : idx < stepIdx ? 'xp-setup-step--done' : ''}`}
              style={{ border: 'none', background: idx === stepIdx ? '#eff6ff' : 'transparent', textAlign: 'left', cursor: 'pointer' }}
            >
              <span className="xp-setup-num">{idx < stepIdx ? <Check size={14} /> : idx + 1}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={logout} style={{ marginTop: 'auto' }}>
          Sign out
        </Button>
      </aside>

      <main className="xp-setup-main">
        <form className="xp-setup-card xp-stack" onSubmit={nextStep}>
          <div>
            <p className="xp-muted" style={{ margin: 0 }}>Step {stepIdx + 1} of {STEPS.length}</p>
            <h2 style={{ margin: '4px 0 0', fontSize: 24 }}>{STEPS[stepIdx].label}</h2>
          </div>

          {stepIdx === 0 && (
            <div className="xp-stack">
              <Input id="cname" label="Company Name" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} required />
              <Input id="lname" label="Legal Company Name" value={company.legalName} onChange={(e) => setCompany({ ...company, legalName: e.target.value })} />
              <div className="xp-grid-2">
                <Select id="sector" label="Sector" value={company.sector} onChange={(e) => setCompany({ ...company, sector: e.target.value })} options={['Technology', 'Construction', 'Manufacturing', 'Healthcare', 'Finance', 'Retail', 'Logistics', 'Other']} />
                <Input id="founded" label="Founded Date" type="date" value={company.foundedDate} onChange={(e) => setCompany({ ...company, foundedDate: e.target.value })} />
              </div>
              <Input id="cmobile" label="Company Phone" value={company.mobile} onChange={(e) => setCompany({ ...company, mobile: e.target.value })} />
            </div>
          )}

          {stepIdx === 1 && (
            <div className="xp-stack">
              <div className="xp-grid-2">
                <Input id="fn" label="First Name" value={personal.firstName} onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })} required />
                <Input id="ln" label="Last Name" value={personal.lastName} onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })} required />
              </div>
              <div className="xp-grid-2">
                <Input id="des" label="Designation" value={personal.designation} onChange={(e) => setPersonal({ ...personal, designation: e.target.value })} placeholder="Founder / HR Manager" />
                <Input id="nat" label="Nationality" value={personal.nationality} onChange={(e) => setPersonal({ ...personal, nationality: e.target.value })} />
              </div>
              <div className="xp-grid-2">
                <Input id="pmob" label="Mobile Number" value={personal.mobile} onChange={(e) => setPersonal({ ...personal, mobile: e.target.value })} />
                <Input id="dob" label="Date of Birth" type="date" value={personal.dateOfBirth} onChange={(e) => setPersonal({ ...personal, dateOfBirth: e.target.value })} />
              </div>
              <Select id="gender" label="Gender" value={personal.gender} onChange={(e) => setPersonal({ ...personal, gender: e.target.value })} options={['Male', 'Female', 'Other', 'Prefer not to say']} />
            </div>
          )}

          {stepIdx === 2 && (
            <div className="xp-stack">
              <div className="xp-grid-2">
                {[
                  { value: '10', label: '1–10 employees' },
                  { value: '50', label: '11–50 employees' },
                  { value: '200', label: '51–200 employees' },
                  { value: '500', label: '201–500 employees' },
                ].map((sz) => (
                  <button
                    key={sz.value}
                    type="button"
                    onClick={() => setEmployeeCount(sz.value)}
                    className="xp-card"
                    style={{
                      cursor: 'pointer',
                      textAlign: 'left',
                      borderColor: String(employeeCount) === sz.value ? '#007aff' : '#e5e7eb',
                      background: String(employeeCount) === sz.value ? '#eff6ff' : '#fff',
                    }}
                  >
                    <strong style={{ fontSize: 16 }}>{sz.label}</strong>
                  </button>
                ))}
              </div>
              <Input id="exactCount" type="number" min="1" label="Or enter exact number of employees" value={employeeCount} onChange={(e) => setEmployeeCount(e.target.value)} />
            </div>
          )}

          {stepIdx === 3 && (
            <div className="xp-stack">
              <Input id="li" label="LinkedIn" placeholder="https://linkedin.com/company/..." value={links.linkedin} onChange={(e) => setLinks({ ...links, linkedin: e.target.value })} />
              <Input id="x" label="X (Twitter)" placeholder="https://x.com/..." value={links.x} onChange={(e) => setLinks({ ...links, x: e.target.value })} />
              <Input id="ig" label="Instagram" placeholder="https://instagram.com/..." value={links.instagram} onChange={(e) => setLinks({ ...links, instagram: e.target.value })} />
              <Input id="fb" label="Facebook" placeholder="https://facebook.com/..." value={links.facebook} onChange={(e) => setLinks({ ...links, facebook: e.target.value })} />
              <Input id="yt" label="YouTube" placeholder="https://youtube.com/..." value={links.youtube} onChange={(e) => setLinks({ ...links, youtube: e.target.value })} />
            </div>
          )}

          {stepIdx === 4 && (
            <div className="xp-grid-2">
              <div className="xp-card xp-stack" style={{ alignItems: 'center', textAlign: 'center' }}>
                <strong>Company Logo</strong>
                {logoUrl && <img src={logoUrl} alt="Logo" style={{ width: 88, height: 88, borderRadius: 16, objectFit: 'cover' }} />}
                <label className="xp-btn xp-btn--secondary xp-btn--sm">
                  <Upload size={14} /> Upload Logo
                  <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], 'company-logo', setLogoUrl)} />
                </label>
              </div>
              <div className="xp-card xp-stack" style={{ alignItems: 'center', textAlign: 'center' }}>
                <strong>Your Profile Picture</strong>
                {avatarUrl && <img src={avatarUrl} alt="Avatar" style={{ width: 88, height: 88, borderRadius: 9999, objectFit: 'cover' }} />}
                <label className="xp-btn xp-btn--secondary xp-btn--sm">
                  <Upload size={14} /> Upload Photo
                  <input type="file" accept="image/*" hidden onChange={(e) => handleUpload(e.target.files?.[0], 'profile-avatar', setAvatarUrl)} />
                </label>
              </div>
            </div>
          )}

          {stepIdx === 5 && (
            <div className="xp-stack">
              <div className="xp-card" style={{ maxHeight: 220, overflowY: 'auto', background: '#f9fafb', fontSize: 13 }}>
                <p><strong>Xentra People Terms of Service</strong></p>
                <p>By continuing, you confirm you are authorized to create and manage this organization workspace, and agree to handle employee personal data in accordance with applicable privacy regulations.</p>
              </div>
              <label className="xp-row" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                <span>I agree to the Terms of Service & Privacy Policy</span>
              </label>
            </div>
          )}

          <div className="xp-row-between" style={{ marginTop: 8 }}>
            <Button variant="secondary" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
              Back
            </Button>
            <Button type="submit" loading={loading}>
              {stepIdx === STEPS.length - 1 ? 'Complete Setup' : 'Save & Continue'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
