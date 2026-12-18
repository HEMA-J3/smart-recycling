import React, { useEffect, useState } from 'react';
import { AlertTriangle, MapPin, Upload, CheckCircle2, CopyCheck } from 'lucide-react';
import { apiFetch, uploadImage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function ComplaintsPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<string[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);

  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [imageUrl, setImageUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ code: string; duplicate?: any } | null>(null);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [catRes, cmpRes] = await Promise.all([
        apiFetch<{ categories: string[] }>('/complaints/categories'),
        apiFetch<{ complaints: any[] }>('/complaints')
      ]);
      setCategories(catRes.categories);
      if (!category && catRes.categories.length > 0) setCategory(catRes.categories[0]);
      setComplaints(cmpRes.complaints);

      if (user?.role === 'admin') {
        const wRes = await apiFetch<{ workers: any[] }>('/admin/workers');
        setWorkers(wRes.workers);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.role]);

  const captureGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLatitude(Number(pos.coords.latitude.toFixed(5)));
        setLongitude(Number(pos.coords.longitude.toFixed(5)));
      },
      () => setError('Unable to retrieve GPS coordinates.')
    );
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImage(file);
      setImageUrl(url);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback(null);
    try {
      const res = await apiFetch<{ complaint: any; possibleDuplicate: any }>('/complaints', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title,
          description,
          location_text: locationText,
          latitude,
          longitude,
          image_url: imageUrl
        })
      });
      setFeedback({ code: res.complaint.complaint_code, duplicate: res.possibleDuplicate });
      setTitle('');
      setDescription('');
      setLocationText('');
      setImageUrl('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const updateComplaint = async (id: number, payload: Record<string, any>) => {
    await apiFetch(`/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    await loadData();
  };

  const statusColors: Record<string, string> = {
    'Submitted': 'bg-slate-100 text-slate-700',
    'Under Review': 'bg-blue-100 text-blue-800',
    'Assigned': 'bg-purple-100 text-purple-800',
    'In Progress': 'bg-amber-100 text-amber-800',
    'Resolved': 'bg-emerald-100 text-emerald-800'
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Community Waste Problem Reporting</h1>
        <p className="text-sm text-slate-600 mt-1">
          Report overflowing bins, illegal dumping, blocked drains, or cleanliness issues in your neighbourhood.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Report Form */}
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Submit New Complaint
          </h2>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
          {feedback && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Complaint Submitted: <span className="font-mono">{feedback.code}</span>
              </div>
              {feedback.duplicate && (
                <div className="text-amber-800 flex items-start gap-1 pt-1">
                  <CopyCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Note: Similar open report ({feedback.duplicate.complaint_code}) detected nearby.</span>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Problem Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Title</label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="e.g. Overflowing bin at 100ft Rd"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              required
              rows={3}
              placeholder="Describe the waste issue..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location / Landmark</label>
            <div className="flex gap-2">
              <input
                value={locationText}
                onChange={e => setLocationText(e.target.value)}
                required
                placeholder="Street, ward, or landmark"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={captureGPS}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                title="Capture GPS"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" /> GPS
              </button>
            </div>
            {latitude && longitude && (
              <div className="text-[11px] text-emerald-700 mt-1">GPS: {latitude}, {longitude}</div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Photograph (Optional)</label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4" />
              <span>{imageUrl ? 'Photo uploaded' : 'Upload evidence photo'}</span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm"
          >
            {submitting ? 'Submitting...' : 'Submit Complaint'}
          </button>
        </form>

        {/* Complaint History & Authority Controls */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 text-sm">
            {user?.role === 'admin' ? 'All Community Complaints (Authority Queue)' : 'Complaint History'}
          </h2>

          {complaints.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No complaints found.</p>
          ) : (
            <div className="space-y-4">
              {complaints.map(c => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-emerald-800 mr-2">{c.complaint_code}</span>
                      <span className="text-xs font-medium text-slate-500">{c.category}</span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusColors[c.status] || 'bg-slate-100'}`}>
                      {c.status}
                    </span>
                  </div>

                  <div className="font-bold text-slate-900 text-sm">{c.title}</div>
                  <p className="text-xs text-slate-600">{c.description}</p>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                    <span>Location: {c.location_text}</span>
                    {c.duplicate_of_code && (
                      <span className="text-amber-700 font-semibold">Possible duplicate of {c.duplicate_of_code}</span>
                    )}
                    {c.resolution_notes && (
                      <span className="text-emerald-700 font-medium">Resolution: {c.resolution_notes}</span>
                    )}
                  </div>

                  {(user?.role === 'admin' || user?.role === 'collection_worker') && (
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <select
                        value={c.status}
                        onChange={e => updateComplaint(c.id, { status: e.target.value })}
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      >
                        {['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'].map(st => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>

                      {user?.role === 'admin' && (
                        <select
                          value={c.assigned_worker_id || ''}
                          onChange={e => updateComplaint(c.id, { assigned_worker_id: e.target.value ? Number(e.target.value) : null, status: 'Assigned' })}
                          className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">Assign Worker...</option>
                          {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const note = window.prompt('Enter resolution note:', c.resolution_notes || '');
                          if (note !== null) updateComplaint(c.id, { resolution_notes: note, status: 'Resolved', verify_completion: true });
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Resolve & Verify
                      </button>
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
