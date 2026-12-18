import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanLine, Truck, Route, Trophy, Leaf, AlertTriangle, ArrowRight, CheckCircle2, Building2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export function DashboardPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [impact, setImpact] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<{ reports: any[] }>('/waste/reports').then(d => setReports(d.reports)).catch(() => {});
    apiFetch<{ collections: any[] }>('/collections').then(d => setCollections(d.collections)).catch(() => {});
    apiFetch('/stats/impact').then(setImpact).catch(() => {});
    apiFetch<{ notifications: any[] }>('/notifications').then(d => setNotifications(d.notifications.slice(0, 5))).catch(() => {});
  }, []);

  const uniqueCategories = new Set(reports.map(r => r.category_slug)).size;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back, {user?.name}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {user?.role === 'collection_worker'
              ? 'Manage your assigned waste pickups and community cleanup tasks.'
              : user?.role === 'facility_manager'
                ? 'Verify incoming waste deliveries and confirm recycling processing.'
                : user?.role === 'admin'
                  ? 'Platform overview — use Admin Authority for full system controls.'
                  : 'Track your waste reports, collection requests, and verified environmental impact.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/scanner" className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2">
            <ScanLine className="w-4 h-4" /> Scan Waste
          </Link>
          <Link to="/complaints" className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Report Issue
          </Link>
        </div>
      </div>

      {/* Role-specific quick banner */}
      {user?.role === 'admin' && (
        <div className="p-4 rounded-xl bg-emerald-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm">Administrator Authority Portal</div>
            <div className="text-xs text-emerald-200">Manage users, verify recycling facilities, assign complaints, and view waste forecasts.</div>
          </div>
          <Link to="/admin" className="px-4 py-2 rounded-lg bg-white text-emerald-950 text-xs font-bold flex items-center gap-1 self-start">
            Open Admin Authority <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Waste Reports</span>
            <ScanLine className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{reports.length}</div>
          <div className="text-xs text-slate-500 mt-1">{uniqueCategories} categories identified</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Collection Requests</span>
            <Truck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{collections.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            {collections.filter(c => c.status !== 'Cancelled' && c.status !== 'Delivered to Facility').length} active
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Verified CO₂ Avoided</span>
            <Leaf className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {impact?.userImpact?.verifiedCo2AvoidedKg ?? 0} kg
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {impact?.userImpact?.verifiedRecycledKg ?? 0} kg verified recycled
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Earned Reward Points</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{user?.points ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Awarded on verified actions</div>
        </div>
      </div>

      {/* Recent Tracking & Announcements */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Route className="w-5 h-5 text-emerald-700" /> Recent Waste Lifecycle Tracking
            </h2>
            <Link to="/tracker" className="text-xs font-semibold text-emerald-700 hover:underline">View All</Link>
          </div>
          {reports.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500">
              No waste reports yet. Use the <Link to="/scanner" className="text-emerald-700 font-semibold hover:underline">AI Waste Scanner</Link> to log your first item.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.slice(0, 5).map(r => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{r.item_name}</div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono text-emerald-700">{r.tracking_id}</span> • {r.category_name} • {r.estimated_weight_kg} kg
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    r.status === 'Recycled' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-700" /> Community Announcements & Updates
          </h2>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No recent updates.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map(n => (
                <div key={n.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="font-semibold text-xs text-slate-900">{n.title}</div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions for Workers & Facility Managers */}
      {(user?.role === 'collection_worker' || user?.role === 'facility_manager') && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Building2 className="w-6 h-6 text-emerald-700" />
            <div>
              <div className="font-bold text-slate-900 text-sm">
                {user.role === 'collection_worker' ? 'Collection Queue & Route Updates' : 'Facility Intake & Recycling Confirmation'}
              </div>
              <div className="text-xs text-slate-600">
                {user.role === 'collection_worker'
                  ? 'Update pickup statuses to Collected or Delivered to Facility.'
                  : 'Confirm waste arrival at your facility and mark items as Recycled.'}
              </div>
            </div>
          </div>
          <Link to="/collections" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold">
            Open Operations
          </Link>
        </div>
      )}
    </div>
  );
}
