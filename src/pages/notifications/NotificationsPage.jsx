import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2, Send } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Card, Badge, EmptyState } from '../../components/ui/UIKit.jsx';

export default function NotificationsPage() {
  const { showToast } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/v1/hrms/notifications');
      setItems(res.data?.notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markAllRead = async () => {
    await api.post('/api/v1/hrms/notifications/read-all');
    showToast('All marked as read.', 'success');
    load();
  };

  const sendTest = async () => {
    await api.post('/api/v1/hrms/notifications/test');
    showToast('Test notification created.', 'success');
    load();
  };

  const clearAll = async () => {
    await api.delete('/api/v1/hrms/notifications');
    load();
  };

  return (
    <div className="xp-stack">
      <div className="xp-page-head" style={{ marginBottom: 4 }}>
        <div>
          <h1>Notifications</h1>
          <p>Stay up to date with attendance, security, and team alerts.</p>
        </div>
        <div className="xp-row">
          <Button variant="secondary" size="sm" onClick={sendTest}><Send size={14} /> Test</Button>
          <Button variant="secondary" size="sm" onClick={markAllRead}><CheckCheck size={14} /> Mark all read</Button>
          <Button variant="ghost" size="sm" onClick={clearAll}><Trash2 size={14} /> Clear</Button>
        </div>
      </div>

      <Card>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}><div className="xp-spinner" style={{ margin: '0 auto' }} /></div>
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up" description="New alerts and reminders will appear here." />
        ) : (
          <div className="xp-stack">
            {items.map((n) => (
              <div
                key={n.id}
                className="xp-row-between"
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: n.readAt ? '#fff' : '#eff6ff',
                  border: '1px solid #e5e7eb',
                }}
              >
                <div>
                  <div className="xp-row">
                    <strong>{n.title}</strong>
                    {!n.readAt && <Badge tone="primary">New</Badge>}
                  </div>
                  <p className="xp-muted" style={{ margin: '4px 0 0' }}>{n.message}</p>
                </div>
                <span className="xp-muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
