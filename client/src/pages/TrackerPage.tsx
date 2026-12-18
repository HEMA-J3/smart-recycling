import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Route, Search, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function TrackerPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [reports, setReports] = useState<any[]>([]);
  const [queryId, setQueryId] = useState(searchParams.get('id') || '');
  const [selected, setSelected] = useState<{ report: any; timeline: any[] } | null>(null);
  const [facilities, setFacilities] = useState<any[]>([]);
  const [error, setError] = useState('');

  const loadReports = async () => {
    try {
      const data = await apiFetch<{ reports: any[] }>('/waste/reports');
      setReports(data.reports);
      if (searchParams.get('id')) {
        loadTimeline(searchParams.get('id')!);
      } else if (data.reports.length > 0 && !selected) {
        loadTimeline(data.reports[0].tracking_id);
      }
    } catch {
      // ignore
    }
  };

  const loadTimeline = async (trackingId: string) => {
    setError('');
    try {
      const data = await apiFetch<{ report: any; timeline: any[] }>(`/waste/tracker/${trackingId}`);
      setSelected(data);
      setQueryId(data.report.tracking_id);
    } catch (err: any) {
      setError(err.message);
      setSelected(null);
    }
  };

  useEffect(() => {
    loadReports();
    apiFetch<{ facilities: any[] }>('/facilities?verified_only=true').then(d => setFacilities(d.facilities)).catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryId.trim()) loadTimeline(queryId.trim());
  };

  const advanceStage = async (stage: string, facilityId?: number) => {
    if (!selected) return;
    await apiFetch(`/waste/reports/${selected.report.id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage, facility_id: facilityId || selected.report.facility_id })
    });
    await loadTimeline(selected.report.tracking_id);
    await loadReports();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Waste Lifecycle Tracker</h1>
          <p className="text-sm text-slate-600 mt-1">
            Track waste from identification through collection to verified facility processing.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={queryId}
              onChange={e => setQueryId(e.target.value)}
              placeholder="Enter Tracking ID (e.g. SR-TRK-...)"
              className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white w-64"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
            Track
          </button>
        </form>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left List */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2 max-h-[540px] overflow-y-auto">
          <h2 className="font-bold text-slate-900 text-sm px-2 pb-2 border-b border-slate-100">Tracked Waste Items</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500 p-4 text-center">No waste items logged yet.</p>
          ) : (
            reports.map(r => (
              <button
                key={r.id}
                onClick={() => loadTimeline(r.tracking_id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selected?.report?.id === r.id
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-white border-slate-100 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-800">{r.tracking_id}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{r.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 mt-1">{r.item_name}</div>
                <div className="text-xs text-slate-500">{r.category_name} • {r.estimated_weight_kg} kg</div>
              </button>
            ))
          )}
        </div>

        {/* Right Timeline */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          {!selected ? (
            <div className="text-center py-16 text-slate-400 text-sm">
              <Route className="w-8 h-8 mx-auto mb-2" />
              Select a waste item or enter a Tracking ID to view its lifecycle.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="font-mono text-xs font-bold text-emerald-700">{selected.report.tracking_id}</span>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">{selected.report.item_name}</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Category: <strong>{selected.report.category_name}</strong> • Weight: <strong>{selected.report.estimated_weight_kg} kg</strong>
                    {selected.report.location_text && <> • Location: <strong>{selected.report.location_text}</strong></>}
                  </p>
                  {selected.report.facility_name && (
                    <p className="text-xs text-emerald-700 mt-1">
                      Facility: <strong>{selected.report.facility_name}</strong>
                    </p>
                  )}
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  {selected.report.status}
                </span>
              </div>

              {/* Role-specific stage controls */}
              {user?.role === 'collection_worker' && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 mr-2">Worker Actions:</span>
                  <button onClick={() => advanceStage('Worker Assigned')} className="px-3 py-1.5 rounded bg-slate-800 text-white text-xs font-semibold">
                    Mark Assigned
                  </button>
                  <button onClick={() => advanceStage('Collected')} className="px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold">
                    Mark Collected
                  </button>
                </div>
              )}

              {(user?.role === 'facility_manager' || user?.role === 'admin') && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-900 mr-2">Facility / Authority Confirmation:</span>
                  <button
                    onClick={() => advanceStage('At Facility', facilities[0]?.id)}
                    className="px-3 py-1.5 rounded bg-blue-700 text-white text-xs font-semibold"
                  >
                    Confirm At Facility
                  </button>
                  <button
                    onClick={() => advanceStage('Recycled', facilities[0]?.id)}
                    className="px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Confirm Recycled
                  </button>
                  <button
                    onClick={() => advanceStage('Safely Disposed', facilities[0]?.id)}
                    className="px-3 py-1.5 rounded bg-slate-700 text-white text-xs font-semibold"
                  >
                    Confirm Safely Disposed
                  </button>
                </div>
              )}

              {/* Timeline */}
              <div className="space-y-4">
                {selected.timeline.map((ev, idx) => (
                  <div key={ev.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        {idx === selected.timeline.length - 1 ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-3.5 h-3.5" />}
                      </div>
                      {idx < selected.timeline.length - 1 && <div className="w-0.5 flex-1 bg-emerald-200 my-1" />}
                    </div>
                    <div className="pb-4">
                      <div className="font-bold text-sm text-slate-900">{ev.stage}</div>
                      <p className="text-xs text-slate-600 mt-0.5">{ev.notes}</p>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {new Date(ev.created_at + 'Z').toLocaleString()} {ev.actor_name ? `• ${ev.actor_name}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
