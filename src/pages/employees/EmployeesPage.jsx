import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download, Trash2, Edit3, Users, KeyRound, MapPin } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, Select, Badge, Drawer, Modal, Avatar, EmptyState } from '../../components/ui/UIKit.jsx';
import { exportToExcel } from '../../utils/exportExcel.js';

export default function EmployeesPage() {
  const { showToast } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [availableSites, setAvailableSites] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [siteModalEmp, setSiteModalEmp] = useState(null);
  const [selectedSiteIds, setSelectedSiteIds] = useState([]);
  const [savingSites, setSavingSites] = useState(false);
  const [loginModalEmp, setLoginModalEmp] = useState(null);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRole, setLoginRole] = useState('Employee');
  const [savingLogin, setSavingLogin] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    department: '',
    role: '',
    phone: '',
    site: 'Headquarters',
    siteIds: [],
    status: 'Active',
    joinedDate: new Date().toISOString().slice(0, 10),
    createLogin: true,
    tempPassword: '',
  });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        api.get('/api/v1/hrms/employees'),
        api.get('/api/v1/hrms/departments').catch(() => ({ data: { departments: [] } })),
      ]);
      if (empRes.data?.success) {
        const list = empRes.data.employees || [];
        setEmployees(list);
        setAvailableSites(empRes.data.sites || []);
        setIsAdmin(Boolean(empRes.data.isAdmin));
        setSelected((prev) => (prev ? list.find((e) => e.id === prev.id) || null : null));
      }
      setDepartments(deptRes.data?.departments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter && e.department !== deptFilter) return false;
      if (siteFilter === '__unassigned__') {
        if ((e.assignedSites || []).length > 0) return false;
      } else if (siteFilter) {
        if (!(e.assignedSiteIds || []).includes(siteFilter)) return false;
      }
      if (!q) return true;
      const siteNames = (e.assignedSites || []).map((s) => s.name).join(' ');
      return [e.id, e.name, e.email, e.role, e.department, siteNames].some((f) =>
        String(f || '').toLowerCase().includes(q)
      );
    });
  }, [employees, search, deptFilter, siteFilter]);

  const openSiteModal = (emp) => {
    setSiteModalEmp(emp);
    setSelectedSiteIds(emp.assignedSiteIds || []);
  };

  const toggleSiteSelection = (siteId) => {
    setSelectedSiteIds((prev) =>
      prev.includes(siteId) ? prev.filter((id) => id !== siteId) : [...prev, siteId]
    );
  };

  const handleSaveSites = async (e) => {
    e.preventDefault();
    if (!siteModalEmp) return;
    setSavingSites(true);
    try {
      const res = await api.put(`/api/v1/hrms/employees/${siteModalEmp.id}/sites`, {
        siteIds: selectedSiteIds,
      });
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

  const handleOnboard = async (e) => {
    e.preventDefault();
    if (form.createLogin && form.tempPassword && form.tempPassword.length < 8) {
      return showToast('Password must be at least 8 characters.', 'error');
    }
    setSaving(true);
    try {
      const res = await api.post('/api/v1/hrms/employees', form);
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to onboard employee.', 'error');
      const emp = res.data.employee;
      if (form.siteIds?.length > 0) {
        await api.put(`/api/v1/hrms/employees/${emp.id}/sites`, { siteIds: form.siteIds }).catch(() => {});
      }
      if (form.createLogin) {
        const prov = await api.post('/api/v1/hrms/lifecycle/accounts/provision', {
          employeeId: emp.id,
          email: emp.email,
          tempPassword: form.tempPassword || undefined,
          role: 'Employee',
        });
        if (prov.data?.success) {
          const shown = prov.data.devTemporaryPassword ? ` (Temp password: ${prov.data.devTemporaryPassword})` : '';
          showToast(`${emp.name} onboarded with login enabled!${shown}`, 'success');
        } else {
          showToast(`${emp.name} created, but login setup failed: ${prov.data?.message || ''}`, 'warning');
        }
      } else {
        showToast(`${emp.name} onboarded as ${emp.id}.`, 'success');
      }
      setOnboardOpen(false);
      setForm({ firstName: '', lastName: '', email: '', department: '', role: '', phone: '', site: 'Headquarters', siteIds: [], status: 'Active', joinedDate: new Date().toISOString().slice(0, 10), createLogin: true, tempPassword: '' });
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to onboard employee.', 'error');
    } finally {
      setSaving(false);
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

  const handleDelete = async (emp) => {
    if (!window.confirm(`Remove ${emp.name} (${emp.id}) from the roster?`)) return;
    const res = await api.delete(`/api/v1/hrms/employees/${emp.id}`);
    if (!res.data?.success) return showToast(res.data?.message || 'Delete failed.', 'error');
    showToast('Employee removed.', 'success');
    setSelected(null);
    load();
  };

  const handleExport = () => {
    exportToExcel({
      sheetName: 'Employees',
      fileName: 'employees_roster.xlsx',
      columns: [
        { header: 'ID', key: 'id', width: 14 },
        { header: 'Name', key: 'name', width: 24 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Department', key: 'department', width: 20 },
        { header: 'Role', key: 'role', width: 22 },
        { header: 'Site', key: 'siteDisplay', width: 24 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Joined Date', key: 'joinedDate', width: 16 },
      ],
      rows: filtered.map((e) => ({
        ...e,
        siteDisplay: (e.assignedSites || []).map((s) => s.name).join(', ') || 'Unassigned',
      })),
    });
  };

  return (
    <div>
      <div className="xp-page-head">
        <div>
          <h1>Employees</h1>
          <p>{employees.length} team member(s) in your organization roster.</p>
        </div>
        <div className="xp-row">
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download size={15} /> Export Excel
          </Button>
          {isAdmin && (
            <>
              <Link to="/dashboard/employees/onboard" className="xp-btn xp-btn--primary xp-btn--sm">
                <Plus size={15} /> Guided Onboarding (SG)
              </Link>
              <Button variant="secondary" size="sm" onClick={() => setOnboardOpen(true)}>
                Quick Add
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="xp-toolbar">
        <div style={{ flex: 1, maxWidth: 340 }}>
          <Input placeholder="Search by name, ID, email..." icon={Search} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="xp-select" style={{ width: 200 }} value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
        </select>
        <select className="xp-select" style={{ width: 200 }} value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)}>
          <option value="">All Sites</option>
          <option value="__unassigned__">Unassigned Site</option>
          {availableSites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      <div className="xp-table-wrap">
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Users} title="No employees found" description="Try adjusting your filters or onboard your first employee." />
        ) : (
          <table className="xp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>ID</th>
                <th>Department</th>
                <th>Role</th>
                <th>Site</th>
                <th>Status</th>
                <th>Login</th>
                <th>Joined</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(emp)}>
                  <td>
                    <div className="xp-row">
                      <Avatar name={emp.name} src={emp.avatar} size={34} />
                      <div>
                        <strong style={{ display: 'block', color: '#0f172a' }}>{emp.name}</strong>
                        <span className="xp-muted" style={{ fontSize: 12 }}>{emp.email}</span>
                      </div>
                    </div>
                  </td>
                  <td><Badge tone="neutral">{emp.id}</Badge></td>
                  <td>{emp.department || 'Unassigned'}</td>
                  <td>{emp.role || '—'}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    {(emp.assignedSites || []).length > 0 ? (
                      <div className="xp-row" style={{ gap: 4, flexWrap: 'wrap' }}>
                        <Badge tone="primary">
                          <MapPin size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} />
                          {emp.assignedSites[0].name}
                        </Badge>
                        {emp.assignedSites.length > 1 && (
                          <Badge tone="neutral">+{emp.assignedSites.length - 1}</Badge>
                        )}
                      </div>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        className="xp-btn xp-btn--ghost xp-btn--sm"
                        style={{ padding: '2px 8px', fontSize: 12, color: '#64748b' }}
                        onClick={() => openSiteModal(emp)}
                      >
                        <MapPin size={12} /> Assign site
                      </button>
                    ) : (
                      <Badge tone="neutral">Unassigned</Badge>
                    )}
                  </td>
                  <td>
                    <Badge tone={emp.status === 'Active' ? 'success' : emp.status === 'Probation' ? 'warning' : 'danger'}>
                      {emp.status}
                    </Badge>
                  </td>
                  <td>
                    {emp.loginBlocked ? (
                      <Badge tone="danger">Blocked</Badge>
                    ) : emp.hasLogin ? (
                      <Badge tone="primary">Enabled</Badge>
                    ) : (
                      <Badge tone="neutral">No Login</Badge>
                    )}
                  </td>
                  <td>{emp.joinedDate || '—'}</td>
                  <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 4 }}>
                      {isAdmin && (
                        <button
                          type="button"
                          className="xp-icon-btn"
                          style={{ color: '#059669' }}
                          onClick={() => openSiteModal(emp)}
                          title="Assign working site"
                        >
                          <MapPin size={15} />
                        </button>
                      )}
                      {isAdmin && !emp.isAdminRow && (
                        <button
                          type="button"
                          className="xp-icon-btn"
                          style={{ color: '#007aff' }}
                          onClick={() => { setLoginModalEmp(emp); setLoginPassword(''); setLoginRole(emp.loginRole || 'Employee'); }}
                          title={emp.hasLogin ? 'Reset Login Password' : 'Create Login Password'}
                        >
                          <KeyRound size={15} />
                        </button>
                      )}
                      <Link to={`/dashboard/employees/${emp.id}/edit/personal`} className="xp-icon-btn" title="Edit">
                        <Edit3 size={15} />
                      </Link>
                      {isAdmin && !emp.isAdminRow && (
                        <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={() => handleDelete(emp)} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Employee Detail Drawer */}
      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || ''} subtitle={`${selected?.id || ''} · ${selected?.role || ''}`}>
        {selected && (
          <div className="xp-stack">
            <div className="xp-row" style={{ gap: 14 }}>
              <Avatar name={selected.name} src={selected.avatar} size={58} />
              <div>
                <h3 style={{ margin: 0 }}>{selected.name}</h3>
                <p className="xp-muted" style={{ margin: '2px 0' }}>{selected.email}</p>
                <Badge tone={selected.status === 'Active' ? 'success' : 'warning'}>{selected.status}</Badge>
              </div>
            </div>
            <div className="xp-card xp-stack" style={{ gap: 10 }}>
              <div className="xp-row-between"><span className="xp-muted">Department</span><strong>{selected.department || 'Unassigned'}</strong></div>
              <div className="xp-row-between"><span className="xp-muted">Phone</span><strong>{selected.phone || '—'}</strong></div>
              <div className="xp-row-between"><span className="xp-muted">Joined Date</span><strong>{selected.joinedDate || '—'}</strong></div>
              <div className="xp-row-between"><span className="xp-muted">Nationality</span><strong>{selected.nationality || '—'}</strong></div>
            </div>
            <div className="xp-card xp-stack" style={{ gap: 10 }}>
              <div className="xp-row-between">
                <strong style={{ fontSize: 13 }}>Working Site(s)</strong>
                {isAdmin && (
                  <Button variant="secondary" size="sm" onClick={() => openSiteModal(selected)}>
                    <MapPin size={13} /> {(selected.assignedSites || []).length > 0 ? 'Change' : 'Assign'}
                  </Button>
                )}
              </div>
              {(selected.assignedSites || []).length > 0 ? (
                <div className="xp-stack" style={{ gap: 6 }}>
                  {selected.assignedSites.map((s) => (
                    <div key={s.id} className="xp-row-between" style={{ padding: '6px 10px', background: '#f8fafc', borderRadius: 8 }}>
                      <div className="xp-row" style={{ gap: 6 }}>
                        <MapPin size={14} color="#007aff" />
                        <span style={{ fontWeight: 500, fontSize: 13 }}>{s.name}</span>
                      </div>
                      <Badge tone={s.mode === 'MANUAL' ? 'neutral' : 'primary'}>
                        {s.mode} · {s.radiusM}m
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="xp-muted" style={{ fontSize: 13 }}>
                  No attendance site assigned yet.
                </span>
              )}
            </div>
            <div className="xp-row" style={{ flexWrap: 'wrap' }}>
              <Link to={`/dashboard/employees/${selected.id}/edit/personal`} className="xp-btn xp-btn--primary" style={{ flex: 1 }}>
                Edit Full Profile
              </Link>
              {isAdmin && !selected.isAdminRow && (
                <Button variant="secondary" onClick={() => { setLoginModalEmp(selected); setLoginPassword(''); setLoginRole(selected.loginRole || 'Employee'); }}>
                  <KeyRound size={15} /> {selected.hasLogin ? 'Reset Password' : 'Create Password'}
                </Button>
              )}
              {isAdmin && !selected.isAdminRow && (
                <Button variant="danger" onClick={() => handleDelete(selected)}>Remove</Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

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
                  className="xp-row-between"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                >
                  <div className="xp-row" style={{ gap: 10 }}>
                    <input
                      type="checkbox"
                      checked={selectedSiteIds.includes(s.id)}
                      onChange={() => toggleSiteSelection(s.id)}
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
            options={['Employee', 'Admin']}
          />
          <p className="xp-muted" style={{ margin: 0, fontSize: 12.5 }}>
            Employees can sign in on the <strong>Login</strong> page using their work email and this password.
          </p>
          <div className="xp-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setLoginModalEmp(null)}>Cancel</Button>
            <Button type="submit" loading={savingLogin}>Save Login Password</Button>
          </div>
        </form>
      </Modal>

      {/* Onboard Employee Drawer */}
      <Drawer open={onboardOpen} onClose={() => setOnboardOpen(false)} title="Onboard Employee" subtitle="Add a new employee to your company roster.">
        <form onSubmit={handleOnboard} className="xp-stack">
          <div className="xp-grid-2">
            <Input id="ofn" label="First Name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            <Input id="oln" label="Last Name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
          </div>
          <Input id="oem" label="Work Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <div className="xp-grid-2">
            <Input id="orl" label="Job Title / Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} required />
            <Select id="odp" label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} options={[{ value: '', label: 'Unassigned' }, ...departments.map((d) => ({ value: d.name, label: d.name }))]} />
          </div>
          <div className="xp-grid-2">
            <Input id="oph" label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input id="ojd" label="Joined Date" type="date" value={form.joinedDate} onChange={(e) => setForm({ ...form, joinedDate: e.target.value })} />
          </div>
          <Select id="ost" label="Employment Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={['Active', 'Probation']} />
          {availableSites.length > 0 && (
            <div className="xp-stack" style={{ gap: 6 }}>
              <span className="xp-label">Working Site(s)</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {availableSites.map((s) => {
                  const checked = (form.siteIds || []).includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="xp-row-between"
                      style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #e5e7eb', cursor: 'pointer', fontSize: 13 }}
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
                        <span>{s.name}</span>
                      </div>
                      <Badge tone={s.mode === 'MANUAL' ? 'neutral' : 'primary'}>{s.mode || 'GPS'}</Badge>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <label className="xp-row" style={{ cursor: 'pointer', marginTop: 4 }}>
            <input
              type="checkbox"
              checked={form.createLogin}
              onChange={(e) => setForm({ ...form, createLogin: e.target.checked })}
            />
            <span>Create login account with password</span>
          </label>
          {form.createLogin && (
            <Input
              id="opwd"
              type="password"
              label="Initial Login Password (min 8 chars)"
              placeholder="Leave blank to auto-generate"
              value={form.tempPassword}
              onChange={(e) => setForm({ ...form, tempPassword: e.target.value })}
            />
          )}
          <Button type="submit" fullWidth size="lg" loading={saving}>Onboard Employee</Button>
        </form>
      </Drawer>
    </div>
  );
}
