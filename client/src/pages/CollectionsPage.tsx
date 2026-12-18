import React, { useEffect, useState } from 'react';
import { Truck, Calendar, MapPin, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function CollectionsPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [facilities, setFacilities] = useState<any[]>([]);

  const [categorySlug, setCategorySlug] = useState('plastic');
  const [weightKg, setWeightKg] = useState('3.0');
  const [pickupAddress, setPickupAddress] = useState(user?.address || '');
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood || '');
  const [preferredDate, setPreferredDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState('09:00 AM - 12:00 PM');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const loadAll = async () => {
    try {
      const [catRes, colRes, facRes] = await Promise.all([
        apiFetch<{ categories: any[] }>('/waste/categories'),
        apiFetch<{ collections: any[] }>('/collections'),
        apiFetch<{ facilities: any[] }>('/facilities?verified_only=true')
      ]);
      setCategories(catRes.categories);
      setCollections(colRes.collections);
      setFacilities(facRes.facilities);
      if (user?.role === 'admin') {
        const wRes = await apiFetch<{ workers: any[] }>('/admin/workers');
        setWorkers(wRes.workers);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, [user?.role]);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      const res = await apiFetch<{ collection: any }>('/collections', {
        method: 'POST',
        body: JSON.stringify({
          category_slug: categorySlug,
          estimated_weight_kg: Number(weightKg) || 2.0,
          pickup_address: pickupAddress,
          neighborhood,
          preferred_date: preferredDate,
          time_slot: timeSlot
        })
      });
      setMessage(`Pickup scheduled! Request Code: ${res.collection.request_code}`);
      await loadAll();
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const updateCollection = async (id: number, payload: Record<string, any>) => {
    await apiFetch(`/collections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Smart Waste Collection Management</h1>
        <p className="text-sm text-slate-600 mt-1">
          Schedule doorstep waste pickups, assign collection workers, and track delivery to verified facilities.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleRequest} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <Truck className="w-4 h-4 text-emerald-700" /> Request Waste Pickup
          </h2>

          {message && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {message}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Waste Category</label>
            <select
              value={categorySlug}
              onChange={e => setCategorySlug(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Est. Weight (kg)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={weightKg}
                onChange={e => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Neighborhood</label>
              <input
                value={neighborhood}
                onChange={e => setNeighborhood(e.target.value)}
                placeholder="e.g. Indiranagar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pickup Address</label>
            <textarea
              value={pickupAddress}
              onChange={e => setPickupAddress(e.target.value)}
              required
              rows={2}
              placeholder="House/Shop no, street, landmark"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Date</label>
              <input
                type="date"
                value={preferredDate}
                onChange={e => setPreferredDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
              <select
                value={timeSlot}
                onChange={e => setTimeSlot(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option>09:00 AM - 12:00 PM</option>
                <option>12:00 PM - 03:00 PM</option>
                <option>03:00 PM - 06:00 PM</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm"
          >
            {submitting ? 'Scheduling...' : 'Schedule Pickup'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 text-sm">Collection Schedule & Operations</h2>
          {collections.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No collection requests yet.</p>
          ) : (
            <div className="space-y-3">
              {collections.map(c => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-emerald-800 mr-2">{c.request_code}</span>
                      <span className="text-xs font-semibold text-slate-700">{c.category_name} ({c.estimated_weight_kg} kg)</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                      {c.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {c.pickup_address}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {c.preferred_date} ({c.time_slot})</span>
                  </div>

                  {(user?.role === 'admin' || user?.role === 'collection_worker') && (
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <select
                        value={c.status}
                        onChange={e => updateCollection(c.id, { status: e.target.value })}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        {['Requested', 'Assigned', 'In Progress', 'Collected', 'Delivered to Facility', 'Cancelled'].map(st => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>

                      {user?.role === 'admin' && (
                        <select
                          value={c.worker_id || ''}
                          onChange={e => updateCollection(c.id, { worker_id: e.target.value ? Number(e.target.value) : null, status: 'Assigned' })}
                          className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">Assign Worker...</option>
                          {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                      )}

                      <select
                        value={c.facility_id || ''}
                        onChange={e => updateCollection(c.id, { facility_id: e.target.value ? Number(e.target.value) : null })}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        <option value="">Target Facility...</option>
                        {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
