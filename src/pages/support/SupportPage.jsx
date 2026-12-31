import React, { useEffect, useState } from 'react';
import { Plus, LifeBuoy, MessageSquare } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, Drawer, Input, Select, EmptyState } from '../../components/ui/UIKit.jsx';

export default function SupportPage() {
  const { showToast } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [remark, setRemark] = useState('');
  const [form, setForm] = useState({ title: '', category: 'General', priority: 'medium', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/v1/hrms/support/tickets');
      setTickets(res.data?.tickets || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const createTicket = async (e) => {
    e.preventDefault();
    const res = await api.post('/api/v1/hrms/support/tickets', form);
    if (!res.data?.success) return showToast(res.data?.message || 'Failed to create ticket.', 'error');
    showToast(`Ticket ${res.data.ticket.reference} created.`, 'success');
    setOpen(false);
    setForm({ title: '', category: 'General', priority: 'medium', description: '' });
    load();
  };

  const viewTicket = async (ref) => {
    const res = await api.get(`/api/v1/hrms/support/tickets/${ref}`);
    if (res.data?.success) setSelected(res.data.ticket);
  };

  const addRemark = async (e) => {
    e.preventDefault();
    if (!remark.trim() || !selected) return;
    await api.post(`/api/v1/hrms/support/tickets/${selected.reference}/remarks`, { remark });
    setRemark('');
    viewTicket(selected.reference);
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Report Issue</h1>
          <p>Submit and track support tickets with your team.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}><Plus size={15} /> New Ticket</Button>
      </div>

      <Card>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : tickets.length === 0 ? (
          <EmptyState icon={LifeBuoy} title="No support tickets" description="Raise a ticket whenever you need help or notice an issue." action={<Button onClick={() => setOpen(true)}>New Ticket</Button>} />
        ) : (
          <div className="xp-table-wrap" style={{ border: 'none' }}>
            <table className="xp-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.reference} style={{ cursor: 'pointer' }} onClick={() => viewTicket(t.reference)}>
                    <td><Badge tone="neutral">{t.reference}</Badge></td>
                    <td><strong>{t.title}</strong></td>
                    <td>{t.category}</td>
                    <td><Badge tone={t.priority === 'high' ? 'danger' : t.priority === 'low' ? 'neutral' : 'warning'}>{t.priority}</Badge></td>
                    <td><Badge tone="primary">{t.status}</Badge></td>
                    <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Drawer open={open} onClose={() => setOpen(false)} title="Create Support Ticket">
        <form onSubmit={createTicket} className="xp-stack">
          <Input id="ttitle" label="Subject" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <div className="xp-grid-2">
            <Select id="tcat" label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={['General', 'Attendance', 'Payroll', 'Security', 'Bug Report']} />
            <Select id="tpri" label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} options={['low', 'medium', 'high']} />
          </div>
          <div className="xp-field">
            <label className="xp-label">Description</label>
            <textarea className="xp-textarea" placeholder="Describe what happened and how to reproduce it" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <Button type="submit" fullWidth size="lg">Submit Ticket</Button>
        </form>
      </Drawer>

      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title || ''} subtitle={`${selected?.reference || ''} · ${selected?.status || ''}`}>
        {selected && (
          <div className="xp-stack">
            <div className="xp-card" style={{ background: '#f9fafb' }}>
              <div dangerouslySetInnerHTML={{ __html: selected.description }} />
            </div>
            <h4 style={{ margin: '8px 0 0' }} className="xp-row"><MessageSquare size={16} /> Remarks</h4>
            {(selected.remarks || []).map((r) => (
              <div key={r.id} className="xp-card" style={{ padding: 12 }}>
                <div className="xp-row-between"><strong>{r.actorName}</strong><span className="xp-muted" style={{ fontSize: 11.5 }}>{new Date(r.createdAt).toLocaleString()}</span></div>
                <p style={{ margin: '6px 0 0', fontSize: 13 }}>{r.summary}</p>
              </div>
            ))}
            <form onSubmit={addRemark} className="xp-stack">
              <textarea className="xp-textarea" placeholder="Write a remark..." value={remark} onChange={(e) => setRemark(e.target.value)} />
              <Button type="submit">Post Remark</Button>
            </form>
          </div>
        )}
      </Drawer>
    </div>
  );
}
