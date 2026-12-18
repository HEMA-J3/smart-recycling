import { useEffect, useState } from 'react';
import { TrendingUp, Info, MapPin } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiFetch } from '../lib/api';

export function PredictionsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/stats/predictions').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading statistical waste forecasts...</div>;
  }

  const combinedSeries = [
    ...(data.historicalMonthly || []).map((m: any) => ({ month: m.month, actual_kg: m.total_kg })),
    ...(data.forecast || []).map((f: any) => ({ month: f.month, forecast_kg: f.projected_kg }))
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-emerald-700" /> Smart Waste Prediction System
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Statistical forecasting of waste generation, collection demand, and high-waste locations.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold">{data.method}</div>
          <p className="mt-0.5">{data.confidenceNote}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-900 text-sm mb-4">Historical Waste vs. 3-Month Statistical Forecast (kg)</h2>
        {combinedSeries.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No historical waste data available for forecasting.</p>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combinedSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="actual_kg" name="Recorded (kg)" stroke="#15803d" strokeWidth={2.5} />
                <Line type="monotone" dataKey="forecast_kg" name="Estimated Forecast (kg)" stroke="#d97706" strokeDasharray="5 5" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" /> High-Waste Locations
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {(data.highWasteLocations || []).map((loc: any, idx: number) => (
              <div key={idx} className="py-2.5 flex items-center justify-between">
                <span className="font-medium text-slate-800">{loc.location}</span>
                <span className="text-xs text-slate-600">{loc.total_kg} kg ({loc.incident_count} reports)</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-3">Estimated Collection Capacity Needs</h3>
          <div className="divide-y divide-slate-100 text-sm">
            {(data.forecast || []).map((f: any) => (
              <div key={f.month} className="py-2.5 flex items-center justify-between">
                <span className="font-medium text-slate-800">{f.month} (Estimate)</span>
                <span className="text-xs text-emerald-800 font-semibold">
                  ~{f.projected_kg} kg • {f.estimated_trucks_needed} collection trip(s)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
