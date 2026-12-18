import { useEffect, useState } from 'react';
import { BookOpen, ShieldAlert, Recycle, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';

export function GuidePage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState('food-organic');

  useEffect(() => {
    apiFetch<{ categories: any[] }>('/waste/categories')
      .then(d => setCategories(d.categories))
      .catch(() => {});
  }, []);

  const filtered = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.description.toLowerCase().includes(search.toLowerCase())
  );

  const active = categories.find(c => c.slug === selectedSlug) || filtered[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Disposal Guide</h1>
          <p className="text-sm text-slate-600 mt-1">
            Simple, safe segregation, reuse, and recycling instructions for all 12 waste streams.
          </p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search waste category..."
            className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white w-64"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="space-y-2">
          {filtered.map(c => (
            <button
              key={c.slug}
              onClick={() => setSelectedSlug(c.slug)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between ${
                active?.slug === c.slug
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-emerald-50'
              }`}
            >
              <span className="font-semibold text-sm">{c.name}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                active?.slug === c.slug ? 'bg-emerald-800 text-emerald-100' : 'bg-slate-100 text-slate-600'
              }`}>
                {c.disposal_type}
              </span>
            </button>
          ))}
        </div>

        {active && (
          <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">{active.disposal_type}</span>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">{active.name}</h2>
                <p className="text-sm text-slate-600 mt-1">{active.description}</p>
              </div>
              <BookOpen className="w-6 h-6 text-emerald-700 shrink-0" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <h3 className="font-bold text-emerald-950 mb-1">Correct Segregation</h3>
                <p className="text-slate-700 text-xs leading-relaxed">{active.segregation_method}</p>
              </div>
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100">
                <h3 className="font-bold text-blue-950 mb-1">Reuse Possibilities</h3>
                <p className="text-slate-700 text-xs leading-relaxed">{active.reuse_possibilities}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h3 className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Recycle className="w-4 h-4 text-emerald-700" /> Recycling Instructions
                </h3>
                <p className="text-slate-700 text-xs leading-relaxed">{active.recycling_instructions}</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <h3 className="font-bold text-amber-950 mb-1 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-700" /> Safety Precautions
                </h3>
                <p className="text-amber-900 text-xs leading-relaxed">{active.safety_precautions}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-950 text-emerald-50 text-xs">
              <strong className="text-emerald-300 uppercase tracking-wider block mb-1">Recommended Disposal</strong>
              {active.disposal_recommendations}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
