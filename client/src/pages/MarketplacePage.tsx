import React, { useEffect, useState } from 'react';
import { ShoppingBag, Sparkles, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

const DIY_IDEAS = [
  { title: 'Glass Jar Pantry & Planters', material: 'Glass', idea: 'Wash and sterilize glass food jars for dry spice storage or small indoor herb planters.' },
  { title: 'Kitchen Scrap Composting', material: 'Food & Organic', idea: 'Layer vegetable peels with dry leaves in an aerated bin to produce rich garden compost in 45 days.' },
  { title: 'Cardboard Organizers', material: 'Paper & Cardboard', idea: 'Cut sturdy corrugated boxes into drawer dividers, magazine holders, or shipping padding.' }
];

export function MarketplacePage() {
  const [listings, setListings] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState('paper-cardboard');
  const [quantityText, setQuantityText] = useState('');
  const [listingType, setListingType] = useState('Offer');
  const [locationText, setLocationText] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async () => {
    const [lRes, cRes] = await Promise.all([
      apiFetch<{ listings: any[] }>('/community/marketplace'),
      apiFetch<{ categories: any[] }>('/waste/categories')
    ]);
    setListings(lRes.listings);
    setCategories(cRes.categories);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiFetch('/community/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          title, description, category_slug: categorySlug,
          quantity_text: quantityText, listing_type: listingType,
          location_text: locationText, contact_info: contactInfo
        })
      });
      setSuccess('Listing published to the Reuse Marketplace!');
      setTitle('');
      setDescription('');
      setQuantityText('');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const claimItem = async (id: number) => {
    await apiFetch(`/community/marketplace/${id}/claim`, { method: 'PATCH' });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Waste-to-Value & Reuse Marketplace</h1>
        <p className="text-sm text-slate-600 mt-1">
          Exchange clean reusable materials, explore DIY upcycling ideas, and keep usable resources in circulation.
        </p>
      </div>

      {/* DIY & Composting Ideas */}
      <div className="grid md:grid-cols-3 gap-4">
        {DIY_IDEAS.map((d, i) => (
          <div key={i} className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
              <Sparkles className="w-3.5 h-3.5" /> {d.material} Upcycling
            </div>
            <div className="font-bold text-slate-900 text-sm mt-1">{d.title}</div>
            <p className="text-xs text-slate-600 mt-1">{d.idea}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3 h-fit">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-emerald-700" /> List Reusable Material
          </h2>
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Safety Moderation: Hazardous, biomedical, sanitary, and battery items are blocked from peer exchange.</span>
          </div>

          {error && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
          {success && <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs">{success}</div>}

          <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="Item Title (e.g. 15 Cardboard Boxes)" className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea value={description} onChange={e => setDescription(e.target.value)} required rows={2} placeholder="Condition & reuse notes..." className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={categorySlug} onChange={e => setCategorySlug(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input value={quantityText} onChange={e => setQuantityText(e.target.value)} required placeholder="Quantity (e.g. 10 jars)" className="px-3 py-2 text-sm border rounded-lg" />
            <select value={listingType} onChange={e => setListingType(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="Offer">Offering</option>
              <option value="Request">Requesting</option>
            </select>
          </div>
          <input value={locationText} onChange={e => setLocationText(e.target.value)} required placeholder="Neighborhood / Pickup Area" className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input value={contactInfo} onChange={e => setContactInfo(e.target.value)} required placeholder="Contact Email or Phone" className="w-full px-3 py-2 text-sm border rounded-lg" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
            Publish Listing
          </button>
        </form>

        <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4 h-fit">
          {listings.length === 0 ? (
            <div className="sm:col-span-2 bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
              No reusable listings available yet.
            </div>
          ) : (
            listings.map(l => (
              <div key={l.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {l.listing_type} • {l.category_name}
                  </span>
                  <span className={`text-[11px] font-semibold ${l.status === 'Available' ? 'text-emerald-700' : 'text-slate-400'}`}>
                    {l.status}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900">{l.title}</h3>
                <p className="text-xs text-slate-600">{l.description}</p>
                <div className="text-xs text-slate-500 pt-1">
                  Qty: <strong>{l.quantity_text}</strong> • {l.location_text}
                </div>
                {l.status === 'Available' ? (
                  <button
                    onClick={() => claimItem(l.id)}
                    className="w-full mt-2 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    Claim / Connect
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-slate-500 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Claimed
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
