import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, Download, Trash2, Plus } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Input } from '../../components/ui/UIKit.jsx';

export default function DepartmentDetailPage() {
  const { id } = useParams();
  const { showToast } = useAuth();
  const [tab, setTab] = useState('positions');
  const [dept, setDept] = useState(null);
  const [positions, setPositions] = useState([]);
  const [projects, setProjects] = useState([]);
  const [files, setFiles] = useState([]);
  const [logs, setLogs] = useState([]);
  const [posTitle, setPosTitle] = useState('');
  const [projName, setProjName] = useState('');

  const loadAll = async () => {
    const [dRes, posRes, prRes, fRes, lRes] = await Promise.all([
      api.get('/api/v1/hrms/departments'),
      api.get(`/api/v1/hrms/departments/${id}/positions`),
      api.get(`/api/v1/hrms/departments/${id}/projects`),
      api.get(`/api/v1/hrms/departments/${id}/files`),
      api.get(`/api/v1/hrms/departments/${id}/logs`),
    ]);
    const found = (dRes.data?.departments || []).find((x) => x.id === id);
    setDept(found || null);
    setPositions(posRes.data?.positions || []);
    setProjects(prRes.data?.projects || []);
    setFiles(fRes.data?.files || []);
    setLogs(lRes.data?.logs || []);
  };

  useEffect(() => { loadAll(); }, [id]);

  const addPosition = async (e) => {
    e.preventDefault();
    if (!posTitle.trim()) return;
    await api.post(`/api/v1/hrms/departments/${id}/positions`, { title: posTitle, openings: 1 });
    setPosTitle('');
    showToast('Open position added.', 'success');
    loadAll();
  };

  const addProject = async (e) => {
    e.preventDefault();
    if (!projName.trim()) return;
    await api.post(`/api/v1/hrms/departments/${id}/projects`, { name: projName, status: 'planning', priority: 'medium' });
    setProjName('');
    showToast('Project created.', 'success');
    loadAll();
  };

  const uploadDeptFile = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    await api.post(`/api/v1/hrms/departments/${id}/files`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    showToast('File uploaded.', 'success');
    loadAll();
  };

  const downloadFile = async (fileId) => {
    const res = await api.get(`/api/v1/hrms/departments/files/${fileId}/download-url`);
    if (res.data?.url) window.open(res.data.url, '_blank');
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <Link to="/dashboard/departments" className="xp-auth-link xp-row" style={{ marginBottom: 6 }}>
            <ArrowLeft size={15} /> Back to Departments
          </Link>
          <h1>{dept?.name || 'Department'}</h1>
          <p>{dept?.description || 'Manage positions, projects, source files, and logs.'}</p>
        </div>
        <Badge tone="primary">{dept?.code || dept?.departmentType}</Badge>
      </div>

      <div className="xp-tabs">
        {['positions', 'projects', 'files', 'logs'].map((t) => (
          <button key={t} type="button" className={`xp-tab ${tab === t ? 'xp-tab--active' : ''}`} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'positions' && (
        <Card title="Open Positions">
          <form onSubmit={addPosition} className="xp-row" style={{ marginBottom: 16 }}>
            <Input placeholder="New position title..." value={posTitle} onChange={(e) => setPosTitle(e.target.value)} className="xp-flex" />
            <Button type="submit" size="sm"><Plus size={14} /> Add</Button>
          </form>
          <div className="xp-stack">
            {positions.map((p) => (
              <div key={p.id} className="xp-row-between" style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><strong>{p.title}</strong><div className="xp-muted">{p.employment_type} · {p.openings} seat(s)</div></div>
                <div className="xp-row">
                  <Badge tone={p.status === 'open' ? 'success' : 'neutral'}>{p.status}</Badge>
                  <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/hrms/departments/${id}/positions/${p.id}`); loadAll(); }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {positions.length === 0 && <span className="xp-muted">No open positions listed.</span>}
          </div>
        </Card>
      )}

      {tab === 'projects' && (
        <Card title="Department Projects">
          <form onSubmit={addProject} className="xp-row" style={{ marginBottom: 16 }}>
            <Input placeholder="New project name..." value={projName} onChange={(e) => setProjName(e.target.value)} />
            <Button type="submit" size="sm"><Plus size={14} /> Add</Button>
          </form>
          <div className="xp-grid-2">
            {projects.map((p) => (
              <div key={p.id} className="xp-card">
                <div className="xp-row-between">
                  <strong>{p.name}</strong>
                  <Badge tone="primary">{p.status}</Badge>
                </div>
                <div className="xp-muted" style={{ marginTop: 6 }}>Priority: {p.priority} · Progress: {p.progress || 0}%</div>
              </div>
            ))}
            {projects.length === 0 && <span className="xp-muted">No projects added yet.</span>}
          </div>
        </Card>
      )}

      {tab === 'files' && (
        <Card
          title="Source Files"
          action={
            <label className="xp-btn xp-btn--primary xp-btn--sm">
              <Upload size={14} /> Upload File
              <input type="file" hidden onChange={(e) => uploadDeptFile(e.target.files?.[0])} />
            </label>
          }
        >
          <div className="xp-stack">
            {files.map((f) => (
              <div key={f.id} className="xp-row-between" style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div><strong>{f.name}</strong><div className="xp-muted">{f.version} · {Math.round((f.file_size || 0) / 1024)} KB</div></div>
                <div className="xp-row">
                  <Button variant="secondary" size="sm" onClick={() => downloadFile(f.id)}><Download size={14} /> Download</Button>
                  <button type="button" className="xp-icon-btn" style={{ color: '#dc2626' }} onClick={async () => { await api.delete(`/api/v1/hrms/departments/files/${f.id}`); loadAll(); }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {files.length === 0 && <span className="xp-muted">No files uploaded yet.</span>}
          </div>
        </Card>
      )}

      {tab === 'logs' && (
        <Card title="Audit Log">
          <div className="xp-stack">
            {logs.map((l) => (
              <div key={l.id} className="xp-row-between" style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <Badge tone="neutral">{l.action}</Badge>
                <span className="xp-muted">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
            {logs.length === 0 && <span className="xp-muted">No activity logs yet.</span>}
          </div>
        </Card>
      )}
    </div>
  );
}
