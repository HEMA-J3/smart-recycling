import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Leaf, ScanLine, AlertTriangle, MapPin, Truck, Trophy, ShieldCheck,
  ArrowRight, Recycle, Users, Building2, CheckCircle2, MessageSquareText
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface PublicStats {
  demoMode: boolean;
  stats: {
    registeredUsers: number;
    wasteReports: number;
    wasteCollectedKg: number;
    wasteRecycledKg: number;
    verifiedFacilities: number;
    resolvedComplaints: number;
    estimatedCo2AvoidedKg: number;
  };
}

interface FacilityPreview {
  id: number;
  name: string;
  facility_type: string;
  address: string;
  operating_hours: string;
  verification_status: string;
}

export function LandingPage() {
  const { user } = useAuth();
  const [data, setData] = useState<PublicStats | null>(null);
  const [facilities, setFacilities] = useState<FacilityPreview[]>([]);

  useEffect(() => {
    apiFetch<PublicStats>('/stats/public').then(setData).catch(() => {});
    apiFetch<{ facilities: FacilityPreview[] }>('/facilities?verified_only=true')
      .then(res => setFacilities(res.facilities.slice(0, 4)))
      .catch(() => {});
  }, []);

  const s = data?.stats;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-xl text-emerald-950">
            <span className="w-9 h-9 rounded-xl bg-emerald-700 flex items-center justify-center text-white">
              <Leaf className="w-5 h-5" />
            </span>
            <span>Smart Recycling</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-emerald-700">How It Works</a>
            <a href="#features" className="hover:text-emerald-700">Features</a>
            <a href="#impact" className="hover:text-emerald-700">Live Impact</a>
            <a href="#facilities" className="hover:text-emerald-700">Facilities</a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/auth?mode=login" className="px-4 py-2 text-sm font-semibold text-emerald-900 hover:text-emerald-700">
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                >
                  Join Community
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {data?.demoMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Demonstration Mode Active — Sample community records are currently loaded for preview.
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 border border-emerald-600/50 text-emerald-200 text-xs font-semibold mb-6">
              <Recycle className="w-3.5 h-3.5" /> Public Community Sustainability Ecosystem
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Intelligent Waste Management for Cleaner Communities.
            </h1>
            <p className="mt-5 text-lg text-emerald-100 leading-relaxed max-w-xl">
              Smart Recycling connects households, businesses, students, waste collectors, recycling facilities, and local authorities on one transparent platform—from AI waste identification to verified recycling.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to={user ? '/scanner' : '/auth?mode=register'}
                className="px-6 py-3.5 rounded-xl bg-white text-emerald-950 font-semibold text-sm hover:bg-emerald-50 transition-colors flex items-center gap-2 shadow-lg"
              >
                <ScanLine className="w-4 h-4 text-emerald-700" />
                {user ? 'Open AI Waste Scanner' : 'Get Started Free'}
              </Link>
              <Link
                to={user ? '/complaints' : '/auth?mode=login'}
                className="px-6 py-3.5 rounded-xl bg-emerald-800/70 border border-emerald-500/40 text-white font-semibold text-sm hover:bg-emerald-800 transition-colors flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-emerald-300" />
                Report a Waste Issue
              </Link>
            </div>
          </div>

          {/* Mission & Vision Card */}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">Our Mission</h3>
              <p className="mt-2 text-sm text-emerald-50 leading-relaxed">
                Make proper waste segregation, hazardous disposal, and neighbourhood reporting effortless for every citizen while giving authorities real-time operational visibility.
              </p>
            </div>
            <div className="border-t border-white/15 pt-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">Our Vision</h3>
              <p className="mt-2 text-sm text-emerald-50 leading-relaxed">
                Zero-landfill communities where every kilogram of recyclable, compostable, and reusable material is tracked transparently to a verified facility.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 text-center">
              <div className="bg-emerald-950/50 rounded-xl p-3">
                <div className="text-lg font-bold text-white">12</div>
                <div className="text-[11px] text-emerald-200">Waste Streams</div>
              </div>
              <div className="bg-emerald-950/50 rounded-xl p-3">
                <div className="text-lg font-bold text-white">4</div>
                <div className="text-[11px] text-emerald-200">Role Portals</div>
              </div>
              <div className="bg-emerald-950/50 rounded-xl p-3">
                <div className="text-lg font-bold text-white">3</div>
                <div className="text-[11px] text-emerald-200">Languages</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real Database Environmental Impact Statistics */}
      <section id="impact" className="py-16 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-2">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Live Platform Statistics</h2>
              <p className="text-sm text-slate-600 mt-1">
                Real-time figures queried directly from the Smart Recycling database.
              </p>
            </div>
            <span className="text-xs font-medium text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full self-start">
              100% Database-Backed
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Registered Users', value: s ? s.registeredUsers : '—', icon: Users },
              { label: 'Waste Reports', value: s ? s.wasteReports : '—', icon: ScanLine },
              { label: 'Collected (kg)', value: s ? `${s.wasteCollectedKg} kg` : '—', icon: Truck },
              { label: 'Verified Recycled', value: s ? `${s.wasteRecycledKg} kg` : '—', icon: Recycle },
              { label: 'Verified Facilities', value: s ? s.verifiedFacilities : '—', icon: Building2 },
              { label: 'Est. CO₂ Avoided', value: s ? `${s.estimatedCo2AvoidedKg} kg` : '—', icon: Leaf }
            ].map((stat, idx) => {
              const Icon = stat.icon;
              return (
                <div key={idx} className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                  <Icon className="w-5 h-5 text-emerald-700 mb-3" />
                  <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                  <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-slate-900">How Smart Recycling Works</h2>
            <p className="text-slate-600 mt-2 text-sm">
              A complete, verifiable lifecycle from household identification to certified facility processing.
            </p>
          </div>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Identify & Guide', desc: 'Scan waste or use the 12-category Disposal Guide for safe segregation and handling.' },
              { step: '02', title: 'Request Pickup or Drop-off', desc: 'Schedule a doorstep collection or locate a verified recycling centre on the map.' },
              { step: '03', title: 'Track Every Stage', desc: 'Follow your unique Tracking ID from collection worker pickup to facility arrival.' },
              { step: '04', title: 'Verified Impact', desc: 'Earn points and badges only when an authorised facility confirms recycling.' }
            ].map(item => (
              <div key={item.step} className="p-6 rounded-2xl bg-emerald-50/60 border border-emerald-100">
                <span className="text-xs font-extrabold text-emerald-700 tracking-wider">STEP {item.step}</span>
                <h3 className="text-lg font-bold text-slate-900 mt-2">{item.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Platform Features */}
      <section id="features" className="py-16 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-8">Integrated Community Modules</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: ScanLine, title: 'AI Waste Scanner', desc: 'Camera & image upload identification across 12 waste categories with uncertainty verification.' },
              { icon: AlertTriangle, title: 'Community Problem Reporting', desc: 'Geo-tagged waste complaints with duplicate detection and authority resolution tracking.' },
              { icon: MapPin, title: 'Recycling Centre Finder', desc: 'Interactive Leaflet map of verified MRF, e-waste, battery, and composting centres.' },
              { icon: MessageSquareText, title: 'Multilingual AI Assistant', desc: 'Voice & text waste guidance in English, Kannada (ಕನ್ನಡ), and Hindi (हिन्दी).' },
              { icon: Trophy, title: 'Challenges & Reuse Marketplace', desc: 'Community drives, verified leaderboards, and safe peer-to-peer material reuse.' },
              { icon: ShieldCheck, title: 'Authority Analytics & Forecasting', desc: 'Statistical waste generation forecasting, worker performance, and facility verification.' }
            ].map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={i} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900">{f.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Available Verified Facilities */}
      <section id="facilities" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Verified Recycling Facilities</h2>
              <p className="text-sm text-slate-600 mt-1">Authorised centres registered on the platform.</p>
            </div>
            <Link to={user ? '/facilities' : '/auth?mode=login'} className="text-sm font-semibold text-emerald-700 hover:underline flex items-center gap-1">
              Explore Map <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {facilities.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
              No verified facilities are currently registered. Administrators can verify facilities or enable Demonstration Mode from the Admin Dashboard.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {facilities.map(f => (
                <div key={f.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {f.verification_status}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{f.name}</h3>
                  <p className="text-xs text-emerald-700 font-medium mt-0.5">{f.facility_type}</p>
                  <p className="text-xs text-slate-600 mt-2">{f.address}</p>
                  <p className="text-[11px] text-slate-500 mt-2">{f.operating_hours}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer CTA */}
      <footer className="bg-emerald-950 text-emerald-100 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 font-bold text-white text-lg">
              <Leaf className="w-5 h-5 text-emerald-400" /> Smart Recycling
            </div>
            <p className="text-xs text-emerald-300 mt-1">
              AI-Powered Community Waste Management & Sustainability Platform
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/auth?mode=register" className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold">
              Create Free Account
            </Link>
            <Link to="/auth?mode=login" className="px-5 py-2.5 rounded-lg border border-emerald-700 text-emerald-100 hover:bg-emerald-900 text-sm font-semibold">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
