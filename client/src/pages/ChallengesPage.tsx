import React, { useEffect, useState } from 'react';
import { Trophy, Award, Users, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function ChallengesPage() {
  const { user } = useAuth();
  const [data, setData] = useState<{ challenges: any[]; leaderboard: any[]; badges: any[]; myBadges: any[] }>({
    challenges: [], leaderboard: [], badges: [], myBadges: []
  });
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [challengeType, setChallengeType] = useState('Plastic-Free');
  const [targetKg, setTargetKg] = useState('200');
  const [rewardPoints, setRewardPoints] = useState('75');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));

  const loadData = async () => {
    const res = await apiFetch<any>('/community/challenges');
    setData(res);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const joinChallenge = async (id: number) => {
    await apiFetch(`/community/challenges/${id}/join`, { method: 'POST' });
    await loadData();
  };

  const createChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/community/challenges', {
      method: 'POST',
      body: JSON.stringify({
        title, description, challenge_type: challengeType,
        target_kg: Number(targetKg), reward_points: Number(rewardPoints),
        start_date: startDate, end_date: endDate
      })
    });
    setShowCreate(false);
    setTitle('');
    setDescription('');
    await loadData();
  };

  const unlockedIds = new Set(data.myBadges.map(b => b.badge_id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Community Recycling Challenges & Rewards</h1>
          <p className="text-sm text-slate-600 mt-1">
            Join neighbourhood drives, earn verified sustainability points, and unlock achievement badges.
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'facility_manager') && (
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Create Challenge
          </button>
        )}
      </div>

      {showCreate && (
        <form onSubmit={createChallenge} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm grid sm:grid-cols-2 gap-3">
          <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="Challenge Title" className="px-3 py-2 text-sm border rounded-lg" />
          <select value={challengeType} onChange={e => setChallengeType(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white">
            <option>Plastic-Free</option>
            <option>E-Waste Drive</option>
            <option>Neighborhood Cleanliness</option>
            <option>Composting Drive</option>
          </select>
          <textarea value={description} onChange={e => setDescription(e.target.value)} required placeholder="Description..." className="sm:col-span-2 px-3 py-2 text-sm border rounded-lg" />
          <input type="number" value={targetKg} onChange={e => setTargetKg(e.target.value)} placeholder="Target kg" className="px-3 py-2 text-sm border rounded-lg" />
          <input type="number" value={rewardPoints} onChange={e => setRewardPoints(e.target.value)} placeholder="Reward Points" className="px-3 py-2 text-sm border rounded-lg" />
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <button type="submit" className="sm:col-span-2 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold">Launch Challenge</button>
        </form>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Active Challenges */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-slate-900 text-sm">Active Campaigns</h2>
          {data.challenges.length === 0 ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
              No active challenges right now.
            </div>
          ) : (
            data.challenges.map(ch => (
              <div key={ch.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-emerald-700 uppercase">{ch.challenge_type}</span>
                    <h3 className="font-bold text-slate-900 text-lg">{ch.title}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                    +{ch.reward_points} Pts
                  </span>
                </div>
                <p className="text-sm text-slate-600">{ch.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {ch.participant_count} participants • Target: {ch.target_kg} kg</span>
                  {ch.is_joined ? (
                    <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold">Joined</span>
                  ) : (
                    <button onClick={() => joinChallenge(ch.id)} className="px-4 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold">
                      Join Campaign
                    </button>
                  )}
                </div>
              </div>
            ))
          )}

          {/* Badges */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-emerald-700" /> Achievement Badges
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {data.badges.map(b => {
                const unlocked = unlockedIds.has(b.id);
                return (
                  <div key={b.id} className={`p-3 rounded-lg border ${unlocked ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-70'}`}>
                    <div className="font-bold text-xs text-slate-900">{b.name} ({b.min_points} pts)</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{b.description}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm h-fit">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-4">
            <Trophy className="w-4 h-4 text-amber-500" /> Community Leaderboard
          </h2>
          <div className="divide-y divide-slate-100">
            {data.leaderboard.map((u, idx) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 text-xs">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{u.neighborhood || 'Community'}</div>
                  </div>
                </div>
                <span className="font-bold text-emerald-700 text-xs">{u.points} pts</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
