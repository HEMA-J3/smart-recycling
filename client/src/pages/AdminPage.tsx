import React, { useEffect, useState } from 'react';
import {
  ShieldCheck, Users, Building2, CheckCircle2, XCircle, Megaphone, Database, Activity
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiFetch } from '../lib/api';

export function AdminPage() {
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [tab, setTab] = useState<'overview' | 'facilities' | 'users' | 'logs'>('overview');

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annStatus, setAnnStatus] = useState('');

  const loadAll = async () => {
    try {
      const [ov, us, fac, lg] = await Promise.all([
        apiFetch('/admin/overview'),
        apiFetch<{ users: any[] }>('/admin/users'),
        apiFetch<{ facilities: any[] }>('/facilities'),
        apiFetch<{ logs: any[] }>('/admin/logs')
      ]);
      setOverview(ov);
      setUsers(us.users);
      setFacilities(fac.facilities);
      setLogs(lg.logs);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleDemoMode = async () => {
    const next = !overview?.demoMode;
    await apiFetch('/admin/demo-mode', {
      method: 'POST',
      body: JSON.stringify({ enabled: next })
    });
    await loadAll();
  };

  const verifyFacility = async (id: number, status: 'Verified' | 'Unverified') => {
    await apiFetch(`/facilities/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status: status })
    });
    await loadAll();
  };

  const updateUser = async (id: number, role: string, is_active: boolean) => {
    await apiFetch(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role, is_active })
    });
    await loadAll();
  };

  const sendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnStatus('');
    await apiFetch('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: annTitle, message: annMessage })
    });
    setAnnTitle('');
    setAnnMessage('');
    setAnnStatus('Announcement broadcasted to all community members.');
  };

  const k = overview?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-emerald-700" /> Admin & Authority Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Platform-wide waste analytics, facility verification, user management, and system controls.
          </p>
        </div>

        <button
          onClick={toggleDemoMode}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
            overview?.demoMode
              ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Database className="w-4 h-4" />
          {overview?.demoMode ? 'Disable Demonstration Mode' : 'Load Demonstration Dataset'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'overview', label: 'Analytics & Overview' },
          { id: 'facilities', label: `Facility Verification (${facilities.length})` },
          { id: 'users', label: `User Management (${users.length})` },
          { id: 'logs', label: 'System Activity Logs' }
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap ${
              tab === t.id ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Registered Users', val: k?.totalUsers ?? 0 },
              { label: 'Waste Reports', val: k?.totalReports ?? 0 },
              { label: 'Collection Requests', val: k?.totalCollections ?? 0 },
              { label: 'Verified Facilities', val: k?.verifiedFacilities ?? 0 },
              { label: 'Waste Collected (kg)', val: `${k?.wasteCollectedKg ?? 0} kg` },
              { label: 'Waste Recycled (kg)', val: `${k?.wasteRecycledKg ?? 0} kg` },
              { label: 'Pending Complaints', val: k?.pendingComplaints ?? 0 },
              { label: 'Resolved Complaints', val: k?.resolvedComplaints ?? 0 }
            ].map((card, i) => (
              <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">{card.label}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{card.val}</div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4 text-sm">Category-wise Waste Mass (kg)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.categoryStats || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="slug" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="weight_kg" fill="#15803d" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4 text-sm flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-700" /> Broadcast Community Announcement
              </h3>
              {annStatus && <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs">{annStatus}</div>}
              <form onSubmit={sendAnnouncement} className="space-y-3">
                <input
                  value={annTitle}
                  onChange={e => setAnnTitle(e.target.value)}
                  required
                  placeholder="Announcement Title"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <textarea
                  value={annMessage}
                  onChange={e => setAnnMessage(e.target.value)}
                  required
                  rows={3}
                  placeholder="Message for citizens, workers, and facilities..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
                  Send Announcement
                </button>
              </form>
            </div>
          </div>

          {/* Worker Performance */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4 text-sm">Collection Worker Performance</h3>
            {(!overview?.workerPerformance || overview.workerPerformance.length === 0) ? (
              <p className="text-sm text-slate-500">No collection workers registered yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2">Worker</th>
                      <th className="py-2">Neighborhood</th>
                      <th className="py-2">Assigned</th>
                      <th className="py-2">Completed</th>
                      <th className="py-2">Collected (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.workerPerformance.map((w: any) => (
                      <tr key={w.id}>
                        <td className="py-2.5 font-medium">{w.name}</td>
                        <td className="py-2.5 text-slate-600">{w.neighborhood || '—'}</td>
                        <td className="py-2.5">{w.total_assigned}</td>
                        <td className="py-2.5 text-emerald-700 font-semibold">{w.completed_pickups}</td>
                        <td className="py-2.5">{w.collected_kg} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'facilities' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-700" /> Facility Verification Queue
          </h3>
          <div className="divide-y divide-slate-100">
            {facilities.map(f => (
              <div key={f.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{f.name}</div>
                  <div className="text-xs text-slate-500">{f.facility_type} • {f.address}</div>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    f.verification_status === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {f.verification_status}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => verifyFacility(f.id, 'Verified')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                  </button>
                  <button
                    onClick={() => verifyFacility(f.id, 'Unverified')}
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Mark Unverified
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-emerald-700" /> Registered Users
          </h3>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Points</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map(u => (
                <tr key={u.id}>
                  <td className="py-2.5 font-medium">{u.name}</td>
                  <td className="py-2.5 text-slate-600">{u.email}</td>
                  <td className="py-2.5">
                    <select
                      value={u.role}
                      onChange={e => updateUser(u.id, e.target.value, Boolean(u.is_active))}
                      className="text-xs border border-slate-300 rounded px-2 py-1"
                    >
                      <option value="public_user">Public User</option>
                      <option value="collection_worker">Collection Worker</option>
                      <option value="facility_manager">Facility Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-2.5">{u.points}</td>
                  <td className="py-2.5">
                    <button
                      onClick={() => updateUser(u.id, u.role, !u.is_active)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-emerald-700" /> System Activity Logs
          </h3>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {logs.map(l => (
              <div key={l.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                <div>
                  <span className="font-bold text-slate-800">{l.action}</span>
                  <span className="text-slate-500 ml-2">by {l.actor_name || 'System'}</span>
                  {l.details && <span className="text-slate-600 ml-2">— {l.details}</span>}
                </div>
                <span className="text-slate-400">{new Date(l.created_at + 'Z').toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
