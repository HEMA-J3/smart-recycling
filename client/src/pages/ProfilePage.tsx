import React, { useEffect, useState } from 'react';
import { UserCircle, Award, Clock, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

interface ActivityLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
}

export function ProfilePage() {
  const { user, badges, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setNeighborhood(user.neighborhood || '');
      setOrganization(user.organization || '');
    }
    apiFetch<{ logs: ActivityLog[] }>('/auth/activity')
      .then(d => setLogs(d.logs))
      .catch(() => {});
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, phone, address, neighborhood, organization })
      });
      await refreshUser();
      setMessage('Profile updated successfully.');
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile & Activity History</h1>
        <p className="text-sm text-slate-600 mt-1">Manage your account details, earned badges, and recent platform activity.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <UserCircle className="w-7 h-7" />
            </div>
            <div>
              <div className="font-bold text-slate-900">{user?.email}</div>
              <div className="text-xs text-emerald-700 font-semibold uppercase">{user?.role.replace('_', ' ')}</div>
            </div>
          </div>

          {message && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{message}</div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input value={name} onChange={e => setName(e.target.value)} required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Neighborhood / Ward</label>
              <input value={neighborhood} onChange={e => setNeighborhood(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization</label>
              <input value={organization} onChange={e => setOrganization(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Default Pickup Address</label>
            <input value={address} onChange={e => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-700" /> Verified Badges ({badges.length})
          </h2>
          {badges.length === 0 ? (
            <p className="text-sm text-slate-500">Earn verified points by recycling waste or resolving community issues to unlock badges.</p>
          ) : (
            <div className="space-y-3">
              {badges.map(b => (
                <div key={b.slug} className="p-3 rounded-lg bg-emerald-50 border border-emerald-100">
                  <div className="font-semibold text-sm text-emerald-950">{b.name}</div>
                  <div className="text-xs text-emerald-700 mt-0.5">{b.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-emerald-700" /> Account Activity History
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500">No activity recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map(log => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                <div>
                  <span className="font-semibold text-slate-800">{log.action.replace(/_/g, ' ')}</span>
                  {log.details && <span className="text-slate-600 ml-2">— {log.details}</span>}
                </div>
                <span className="text-xs text-slate-400">{new Date(log.created_at + 'Z').toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
