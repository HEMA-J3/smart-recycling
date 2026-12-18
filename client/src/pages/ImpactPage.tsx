import { useEffect, useState } from 'react';
import { BarChart3, Leaf, Info } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiFetch } from '../lib/api';

export function ImpactPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/stats/impact').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading environmental impact data...</div>;
  }

  const u = data.userImpact;
  const c = data.communityImpact;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-emerald-700" /> Environmental Impact Calculator
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Transparent sustainability metrics distinguishing verified recycled mass from in-pipeline estimates.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{data.methodologyNote}</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Your Verified Recycled</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{u.verifiedRecycledKg} kg</div>
          <div className="text-xs text-slate-500 mt-1">{u.verifiedCo2AvoidedKg} kg CO₂ avoided</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Your In-Pipeline (Est.)</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{u.collectedInPipelineKg} kg</div>
          <div className="text-xs text-slate-500 mt-1">~{u.estimatedPipelineCo2Kg} kg CO₂ est.</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Community Diverted</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{c.landfillDivertedKg} kg</div>
          <div className="text-xs text-slate-500 mt-1">{c.totalVerifiedRecycledKg} kg verified recycled</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1">
            <Leaf className="w-3.5 h-3.5 text-emerald-700" /> Community CO₂ Avoided
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{c.verifiedCo2AvoidedKg} kg</div>
          <div className="text-xs text-slate-500 mt-1">{c.reusableItemsRecovered} items reused</div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-900 text-sm mb-4">Monthly Environmental Progress (kg)</h2>
        {data.monthlyProgress.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No monthly waste records yet.</p>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total_kg" name="Total Reported (kg)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recycled_kg" name="Verified Recycled (kg)" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
