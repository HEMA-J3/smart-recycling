import { Router } from 'express';
import { db } from '../db/database.js';
import { isDemoMode } from '../db/seed.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Public real-time database statistics (no fabricated numbers)
router.get('/public', (_req, res) => {
  const usersCount = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE is_active = 1`).get().count;
  const reportsCount = db.prepare(`SELECT COUNT(*) AS count FROM waste_reports`).get().count;
  const collectedKg = db.prepare(`
    SELECT COALESCE(SUM(estimated_weight_kg), 0) AS total
    FROM waste_reports
    WHERE status IN ('Collected', 'At Facility', 'Recycled', 'Safely Disposed')
  `).get().total;
  const recycledKg = db.prepare(`
    SELECT COALESCE(SUM(estimated_weight_kg), 0) AS total
    FROM waste_reports
    WHERE status = 'Recycled'
  `).get().total;
  const verifiedFacilities = db.prepare(`
    SELECT COUNT(*) AS count FROM recycling_facilities WHERE verification_status = 'Verified'
  `).get().count;
  const resolvedComplaints = db.prepare(`
    SELECT COUNT(*) AS count FROM complaints WHERE status = 'Resolved'
  `).get().count;
  const co2AvoidedKg = db.prepare(`
    SELECT COALESCE(SUM(wr.estimated_weight_kg * wc.co2_factor_kg_per_kg), 0) AS total
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    WHERE wr.status IN ('Recycled', 'At Facility', 'Collected')
  `).get().total;

  return res.json({
    demoMode: isDemoMode(),
    stats: {
      registeredUsers: usersCount,
      wasteReports: reportsCount,
      wasteCollectedKg: Number(collectedKg.toFixed(2)),
      wasteRecycledKg: Number(recycledKg.toFixed(2)),
      verifiedFacilities,
      resolvedComplaints,
      estimatedCo2AvoidedKg: Number(co2AvoidedKg.toFixed(2))
    }
  });
});

// Environmental Impact Calculator (authenticated)
router.get('/impact', authenticate, (req, res) => {
  const userId = req.user.id;

  const userVerifiedRecycled = db.prepare(`
    SELECT COALESCE(SUM(wr.estimated_weight_kg), 0) AS kg,
           COALESCE(SUM(wr.estimated_weight_kg * wc.co2_factor_kg_per_kg), 0) AS co2
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    WHERE wr.user_id = ? AND wr.status = 'Recycled'
  `).get(userId);

  const userInProgress = db.prepare(`
    SELECT COALESCE(SUM(wr.estimated_weight_kg), 0) AS kg,
           COALESCE(SUM(wr.estimated_weight_kg * wc.co2_factor_kg_per_kg), 0) AS co2
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    WHERE wr.user_id = ? AND wr.status IN ('Collected', 'At Facility', 'Safely Disposed')
  `).get(userId);

  const communityCollected = db.prepare(`
    SELECT COALESCE(SUM(estimated_weight_kg), 0) AS kg
    FROM waste_reports
    WHERE status IN ('Collected', 'At Facility', 'Recycled', 'Safely Disposed')
  `).get().kg;

  const communityRecycled = db.prepare(`
    SELECT COALESCE(SUM(wr.estimated_weight_kg), 0) AS kg,
           COALESCE(SUM(wr.estimated_weight_kg * wc.co2_factor_kg_per_kg), 0) AS co2
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    WHERE wr.status = 'Recycled'
  `).get();

  const reusableRecovered = db.prepare(`
    SELECT COUNT(*) AS count FROM marketplace_listings WHERE status = 'Claimed'
  `).get().count;

  const monthlyProgress = db.prepare(`
    SELECT strftime('%Y-%m', wr.created_at) AS month,
           ROUND(COALESCE(SUM(wr.estimated_weight_kg), 0), 2) AS total_kg,
           ROUND(COALESCE(SUM(CASE WHEN wr.status = 'Recycled' THEN wr.estimated_weight_kg ELSE 0 END), 0), 2) AS recycled_kg,
           ROUND(COALESCE(SUM(wr.estimated_weight_kg * wc.co2_factor_kg_per_kg), 0), 2) AS co2_avoided_kg
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    GROUP BY month
    ORDER BY month ASC
    LIMIT 12
  `).all();

  const categoryBreakdown = db.prepare(`
    SELECT wc.name, wc.slug, wc.color_hex, wc.co2_factor_kg_per_kg,
           ROUND(COALESCE(SUM(wr.estimated_weight_kg), 0), 2) AS total_kg,
           COUNT(wr.id) AS report_count
    FROM waste_categories wc
    LEFT JOIN waste_reports wr ON wr.category_slug = wc.slug
    GROUP BY wc.id
    ORDER BY total_kg DESC
  `).all();

  return res.json({
    demoMode: isDemoMode(),
    userImpact: {
      verifiedRecycledKg: Number(userVerifiedRecycled.kg.toFixed(2)),
      verifiedCo2AvoidedKg: Number(userVerifiedRecycled.co2.toFixed(2)),
      collectedInPipelineKg: Number(userInProgress.kg.toFixed(2)),
      estimatedPipelineCo2Kg: Number(userInProgress.co2.toFixed(2))
    },
    communityImpact: {
      totalCollectedKg: Number(communityCollected.toFixed(2)),
      totalVerifiedRecycledKg: Number(communityRecycled.kg.toFixed(2)),
      landfillDivertedKg: Number((communityCollected).toFixed(2)),
      reusableItemsRecovered: reusableRecovered,
      verifiedCo2AvoidedKg: Number(communityRecycled.co2.toFixed(2)),
      activeParticipants: db.prepare(`SELECT COUNT(DISTINCT user_id) AS c FROM waste_reports`).get().c
    },
    monthlyProgress,
    categoryBreakdown,
    methodologyNote: 'CO2 avoided is calculated as (waste weight in kg × category EPA/IPCC-aligned emission factor). Verified metrics include only items confirmed as Recycled by an authorized facility; collected/in-transit items are shown separately as estimates.'
  });
});

// Smart Waste Prediction System (Admin & Authority statistical forecasting)
router.get('/predictions', authenticate, requireRole('admin', 'facility_manager'), (_req, res) => {
  const monthlySeries = db.prepare(`
    SELECT strftime('%Y-%m', created_at) AS month,
           COUNT(*) AS reports,
           ROUND(COALESCE(SUM(estimated_weight_kg), 0), 2) AS total_kg
    FROM waste_reports
    GROUP BY month
    ORDER BY month ASC
  `).all();

  const categoryTrends = db.prepare(`
    SELECT wc.name, wc.slug, wc.color_hex,
           COUNT(wr.id) AS total_reports,
           ROUND(COALESCE(SUM(wr.estimated_weight_kg), 0), 2) AS total_kg,
           ROUND(COALESCE(SUM(CASE WHEN wr.created_at >= datetime('now', '-30 days') THEN wr.estimated_weight_kg ELSE 0 END), 0), 2) AS recent_30d_kg
    FROM waste_categories wc
    LEFT JOIN waste_reports wr ON wr.category_slug = wc.slug
    GROUP BY wc.id
    ORDER BY recent_30d_kg DESC, total_kg DESC
  `).all();

  const highWasteLocations = db.prepare(`
    SELECT COALESCE(NULLIF(location_text, ''), 'Unspecified') AS location,
           COUNT(*) AS incident_count,
           ROUND(COALESCE(SUM(estimated_weight_kg), 0), 2) AS total_kg
    FROM waste_reports
    GROUP BY location
    ORDER BY total_kg DESC, incident_count DESC
    LIMIT 6
  `).all();

  const collectionDemand = db.prepare(`
    SELECT status, COUNT(*) AS count, ROUND(COALESCE(SUM(estimated_weight_kg), 0), 2) AS total_kg
    FROM collection_requests
    GROUP BY status
  `).all();

  // Statistical linear regression / moving average forecast (honest, transparent, never fabricated)
  const n = monthlySeries.length;
  let forecast = [];
  let method = 'Insufficient Historical Data';
  let confidenceNote = 'At least 2 months of recorded waste reports are needed to compute a statistical trend.';

  if (n >= 1) {
    const weights = monthlySeries.map(m => m.total_kg);
    const avg = weights.reduce((a, b) => a + b, 0) / n;
    let slope = 0;

    if (n >= 2) {
      const xMean = (n - 1) / 2;
      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        num += (i - xMean) * (weights[i] - avg);
        den += (i - xMean) * (i - xMean);
      }
      slope = den !== 0 ? num / den : 0;
      method = 'Ordinary Least Squares Linear Trend (Statistical Estimate)';
      confidenceNote = `Computed from ${n} historical month(s) of recorded database entries. All future values are statistical estimates, not guaranteed outcomes.`;
    } else {
      method = 'Single-Period Baseline Average (Statistical Estimate)';
      confidenceNote = 'Only 1 historical month exists; future months are projected at the current baseline average until more data accumulates.';
    }

    const now = new Date();
    for (let step = 1; step <= 3; step++) {
      const futureDate = new Date(now.getFullYear(), now.getMonth() + step, 1);
      const label = futureDate.toISOString().slice(0, 7);
      const projectedKg = Math.max(0, Number((avg + slope * (n - 1 + step - (n - 1) / 2)).toFixed(2)));
      forecast.push({
        month: label,
        projected_kg: projectedKg,
        estimated_trucks_needed: Math.max(1, Math.ceil(projectedKg / 500)),
        is_estimate: true
      });
    }
  }

  return res.json({
    demoMode: isDemoMode(),
    method,
    confidenceNote,
    historicalMonthly: monthlySeries,
    forecast,
    categoryTrends,
    highWasteLocations,
    collectionDemand
  });
});

export default router;
