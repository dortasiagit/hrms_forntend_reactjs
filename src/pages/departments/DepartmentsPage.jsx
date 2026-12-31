import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Building2, Users, Briefcase, Trash2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Input, Select, EmptyState } from '../../components/ui/UIKit.jsx';

export default function DepartmentsPage() {
  const { showToast } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', departmentType: 'MAIN', parentDepartmentId: '', description: '' });
  const [saving, setSaving] = useState(false);

  const mainDepartments = departments.filter((d) => (d.departmentType || 'MAIN') === 'MAIN');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/v1/hrms/departments');
      if (res.data?.success) {
        setDepartments(res.data.departments || []);
        setIsAdmin(Boolean(res.data.isAdmin));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.departmentType === 'BRANCH' && !form.parentDepartmentId) {
      return showToast('Please select a parent MAIN department for a branch.', 'error');
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        parentDepartmentId: form.departmentType === 'BRANCH' ? form.parentDepartmentId : null,
      };
      const res = await api.post('/api/v1/hrms/departments', payload);
      if (!res.data?.success) return showToast(res.data?.message || 'Failed to create department.', 'error');
      showToast('Department created.', 'success');
      setAddOpen(false);
      setForm({ name: '', code: '', departmentType: 'MAIN', parentDepartmentId: '', description: '' });
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to create department.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    try {
      const res = await api.delete(`/api/v1/hrms/departments/${dept.id}`);
      if (!res.data?.success) return showToast(res.data?.message || 'Delete failed.', 'error');
      showToast('Department deleted.', 'success');
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete department.', 'error');
    }
  };

  return (
    <div>
      <div className="xp-page-head">
        <div>
          <h1>Departments</h1>
          <p>Organize teams, open positions, projects, and department documents.</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus size={15} /> Add Department
          </Button>
        )}
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
      ) : departments.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No departments yet"
            description="Create your first department to organize employees, projects, and files."
            action={isAdmin && <Button onClick={() => setAddOpen(true)}><Plus size={15} /> Add Department</Button>}
          />
        </Card>
      ) : (
        <div className="xp-grid-3">
          {departments.map((d) => (
            <Card key={d.id}>
              <div className="xp-row-between" style={{ marginBottom: 12 }}>
                <div className="xp-kpi-icon"><Building2 size={20} /></div>
                <div className="xp-row" style={{ gap: 6 }}>
                  <Badge tone={d.status === 'active' ? 'success' : 'neutral'}>{d.departmentType || 'MAIN'}</Badge>
                  {isAdmin && (
                    <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={() => handleDelete(d)}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
              <Link to={`/dashboard/departments/${d.id}`}>
                <h3 style={{ margin: '0 0 4px', color: '#0f172a', fontSize: 16.5 }}>{d.name}</h3>
              </Link>
              <p className="xp-muted" style={{ margin: '0 0 14px', minHeight: 36 }}>{d.description || 'No description provided.'}</p>
              <div className="xp-row-between" style={{ paddingTop: 12, borderTop: '1px solid #f1f5f9', fontSize: 13 }}>
                <span className="xp-row"><Users size={14} color="#6b7280" /> {d.employeeCount} members</span>
                <span className="xp-row"><Briefcase size={14} color="#6b7280" /> {d.openPositions} open</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer open={addOpen} onClose={() => setAddOpen(false)} title="Add Department" subtitle="Create a main or branch department.">
        <form onSubmit={handleCreate} className="xp-stack">
          <Input id="dname" label="Department Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <div className="xp-grid-2">
            <Input id="dcode" label="Code" placeholder="ENG" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <Select
              id="dtype"
              label="Type"
              value={form.departmentType}
              onChange={(e) => setForm({ ...form, departmentType: e.target.value, parentDepartmentId: '' })}
              options={['MAIN', 'BRANCH']}
            />
          </div>
          {form.departmentType === 'BRANCH' && (
            <Select
              id="dparent"
              label="Parent Department"
              value={form.parentDepartmentId}
              onChange={(e) => setForm({ ...form, parentDepartmentId: e.target.value })}
              options={[
                { value: '', label: 'Select a MAIN department…' },
                ...mainDepartments.map((d) => ({ value: d.id, label: d.name })),
              ]}
              required
            />
          )}
          <div className="xp-field">
            <label className="xp-label">Description</label>
            <textarea className="xp-textarea" placeholder="Describe the department’s responsibilities" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <Button type="submit" fullWidth size="lg" loading={saving}>Create Department</Button>
        </form>
      </Drawer>
    </div>
  );
}
