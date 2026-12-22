import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download, Trash2, Edit3, Users } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Input, Select, Badge, Drawer, Avatar, EmptyState } from '../../components/ui/UIKit.jsx';
import { exportToExcel } from '../../utils/exportExcel.js';

export default function EmployeesPage() {
  const { showToast } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    department: '',
    role: '',
    phone: '',
    site: 'Headquarters',
    status: 'Active',
    joinedDate: new Date().toISOString().slice(0, 10),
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
        setEmployees(empRes.data.employees || []);
        setIsAdmin(Boolean(empRes.data.isAdmin));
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
      if (!q) return true;
      return [e.id, e.name, e.email, e.role, e.department].some((f) => String(f || '').toLowerCase().includes(q));
    });
  }, [employees, search, deptFilter]);

  const handleOnboard = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/v1/hrms/employees', form);
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to onboard employee.', 'error');
      showToast(`${res.data.employee.name} onboarded as ${res.data.employee.id}.`, 'success');
      setOnboardOpen(false);
      setForm({ firstName: '', lastName: '', email: '', department: '', role: '', phone: '', site: 'Headquarters', status: 'Active', joinedDate: new Date().toISOString().slice(0, 10) });
      load();
    } finally {
      setSaving(false);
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
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Joined Date', key: 'joinedDate', width: 16 },
      ],
      rows: filtered,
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
            <Button size="sm" onClick={() => setOnboardOpen(true)}>
              <Plus size={15} /> Onboard Employee
            </Button>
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
                <th>Status</th>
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
                  <td>
                    <Badge tone={emp.status === 'Active' ? 'success' : emp.status === 'Probation' ? 'warning' : 'danger'}>
                      {emp.status}
                    </Badge>
                  </td>
                  <td>{emp.joinedDate || '—'}</td>
                  <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <div className="xp-row" style={{ justifyContent: 'flex-end', gap: 4 }}>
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
              <div className="xp-row-between"><span className="xp-muted">Site</span><strong>{selected.site || '—'}</strong></div>
              <div className="xp-row-between"><span className="xp-muted">Joined Date</span><strong>{selected.joinedDate || '—'}</strong></div>
              <div className="xp-row-between"><span className="xp-muted">Nationality</span><strong>{selected.nationality || '—'}</strong></div>
            </div>
            <div className="xp-row">
              <Link to={`/dashboard/employees/${selected.id}/edit/personal`} className="xp-btn xp-btn--primary" style={{ flex: 1 }}>
                Edit Full Profile
              </Link>
              {isAdmin && !selected.isAdminRow && (
                <Button variant="danger" onClick={() => handleDelete(selected)}>Remove</Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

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
          <Button type="submit" fullWidth size="lg" loading={saving}>Onboard Employee</Button>
        </form>
      </Drawer>
    </div>
  );
}
