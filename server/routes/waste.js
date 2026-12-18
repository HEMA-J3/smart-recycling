import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { authenticate, logActivity, createNotification, awardVerifiedPoints } from '../middleware/auth.js';

const router = Router();

// Public: List all 12 waste categories & disposal guide
router.get('/categories', (_req, res) => {
  const categories = db.prepare(`SELECT * FROM waste_categories ORDER BY id ASC`).all();
  return res.json({ categories });
});

// Create a waste report (from AI Scanner or manual entry) -> generates unique tracking ID
router.post('/reports', authenticate, (req, res) => {
  try {
    const {
      category_slug,
      item_name,
      estimated_weight_kg = 1.0,
      image_url = '',
      ai_confidence = null,
      ai_verified_by_user = false,
      location_text = '',
      latitude = null,
      longitude = null,
      notes = ''
    } = req.body;

    if (!category_slug || !item_name) {
      return res.status(400).json({ error: 'Category and item name are required.' });
    }
    const category = db.prepare(`SELECT * FROM waste_categories WHERE slug = ?`).get(category_slug);
    if (!category) {
      return res.status(400).json({ error: 'Invalid waste category.' });
    }

    const weight = Math.max(0.1, Number(estimated_weight_kg) || 1.0);
    const trackingId = `SR-TRK-${crypto.randomInt(10000, 99999)}`;

    const result = db.prepare(`
      INSERT INTO waste_reports (
        tracking_id, user_id, category_slug, item_name, estimated_weight_kg,
        image_url, ai_confidence, ai_verified_by_user, status, location_text,
        latitude, longitude, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Identified', ?, ?, ?, ?)
    `).run(
      trackingId, req.user.id, category_slug, item_name.trim(), weight,
      image_url, ai_confidence, ai_verified_by_user ? 1 : 0, location_text,
      latitude, longitude, notes
    );

    const reportId = result.lastInsertRowid;

    db.prepare(`
      INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes)
      VALUES (?, 'Identified', ?, ?, ?)
    `).run(reportId, req.user.id, req.user.role, `Identified as ${category.name} (${item_name.trim()}).`);

    db.prepare(`
      INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes)
      VALUES (?, 'Disposal Guided', ?, 'system', ?)
    `).run(reportId, req.user.id, `Guidance provided: ${category.disposal_type} — ${category.disposal_recommendations}`);

    db.prepare(`UPDATE waste_reports SET status = 'Disposal Guided' WHERE id = ?`).run(reportId);

    logActivity(req.user.id, 'WASTE_REPORTED', 'waste_report', trackingId, `${item_name} (${category.name})`);

    const report = db.prepare(`
      SELECT wr.*, wc.name AS category_name, wc.disposal_type, wc.color_hex
      FROM waste_reports wr
      JOIN waste_categories wc ON wc.slug = wr.category_slug
      WHERE wr.id = ?
    `).get(reportId);

    return res.status(201).json({ report, category });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to log waste report: ' + err.message });
  }
});

// List waste reports (scoped by role)
router.get('/reports', authenticate, (req, res) => {
  const { status, category_slug, search } = req.query;
  let sql = `
    SELECT wr.*, wc.name AS category_name, wc.disposal_type, wc.color_hex,
           u.name AS reporter_name, f.name AS facility_name, w.name AS worker_name
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    JOIN users u ON u.id = wr.user_id
    LEFT JOIN recycling_facilities f ON f.id = wr.facility_id
    LEFT JOIN users w ON w.id = wr.worker_id
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'public_user') {
    sql += ` AND wr.user_id = ?`;
    params.push(req.user.id);
  } else if (req.user.role === 'collection_worker') {
    sql += ` AND (wr.worker_id = ? OR wr.status IN ('Collection Requested', 'Worker Assigned'))`;
    params.push(req.user.id);
  } else if (req.user.role === 'facility_manager') {
    sql += ` AND (f.manager_user_id = ? OR wr.status IN ('Collected', 'At Facility', 'Recycled', 'Safely Disposed'))`;
    params.push(req.user.id);
  }

  if (status) {
    sql += ` AND wr.status = ?`;
    params.push(status);
  }
  if (category_slug) {
    sql += ` AND wr.category_slug = ?`;
    params.push(category_slug);
  }
  if (search) {
    sql += ` AND (wr.tracking_id LIKE ? OR wr.item_name LIKE ? OR wr.location_text LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  sql += ` ORDER BY wr.created_at DESC`;
  const reports = db.prepare(sql).all(...params);
  return res.json({ reports });
});

// Get full lifecycle timeline for a single tracking ID or report ID
router.get('/tracker/:trackingId', authenticate, (req, res) => {
  const { trackingId } = req.params;
  const report = db.prepare(`
    SELECT wr.*, wc.name AS category_name, wc.disposal_type, wc.color_hex,
           u.name AS reporter_name, f.name AS facility_name, f.address AS facility_address,
           w.name AS worker_name
    FROM waste_reports wr
    JOIN waste_categories wc ON wc.slug = wr.category_slug
    JOIN users u ON u.id = wr.user_id
    LEFT JOIN recycling_facilities f ON f.id = wr.facility_id
    LEFT JOIN users w ON w.id = wr.worker_id
    WHERE wr.tracking_id = ? OR CAST(wr.id AS TEXT) = ?
  `).get(trackingId, trackingId);

  if (!report) {
    return res.status(404).json({ error: 'Waste tracking record not found.' });
  }

  if (req.user.role === 'public_user' && report.user_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only view tracking details for your own waste reports.' });
  }

  const timeline = db.prepare(`
    SELECT wte.*, u.name AS actor_name
    FROM waste_tracking_events wte
    LEFT JOIN users u ON u.id = wte.actor_id
    WHERE wte.waste_report_id = ?
    ORDER BY wte.created_at ASC, wte.id ASC
  `).all(report.id);

  return res.json({ report, timeline });
});

// Update lifecycle stage (role-guarded: workers cannot mark Recycled; only facility_manager or admin can mark At Facility / Recycled / Safely Disposed)
router.patch('/reports/:id/stage', authenticate, (req, res) => {
  const { id } = req.params;
  const { stage, notes = '', facility_id = null } = req.body;

  const report = db.prepare(`SELECT * FROM waste_reports WHERE id = ?`).get(id);
  if (!report) return res.status(404).json({ error: 'Waste report not found.' });

  const workerStages = ['Worker Assigned', 'Collected'];
  const facilityStages = ['At Facility', 'Recycled', 'Safely Disposed'];

  if (req.user.role === 'public_user') {
    return res.status(403).json({ error: 'Public users cannot advance processing stages directly.' });
  }
  if (req.user.role === 'collection_worker' && !workerStages.includes(stage)) {
    return res.status(403).json({ error: 'Collection workers can only update to Worker Assigned or Collected. Facility confirmation is required for recycling.' });
  }
  if (req.user.role === 'facility_manager' && !facilityStages.includes(stage)) {
    return res.status(403).json({ error: 'Facility managers update stages from At Facility onward.' });
  }

  const targetFacilityId = facility_id || report.facility_id;
  const targetWorkerId = req.user.role === 'collection_worker' ? req.user.id : report.worker_id;

  db.prepare(`
    UPDATE waste_reports
    SET status = ?, facility_id = ?, worker_id = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(stage, targetFacilityId, targetWorkerId, report.id);

  db.prepare(`
    INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(report.id, stage, req.user.id, req.user.role, notes || `Stage updated to ${stage}`);

  // Award verified points ONLY when confirmed Recycled or Safely Disposed
  if (stage === 'Recycled' || stage === 'Safely Disposed') {
    const pts = Math.max(10, Math.round(report.estimated_weight_kg * 5));
    awardVerifiedPoints(report.user_id, pts, `Verified ${stage} (${report.tracking_id})`);
  }

  createNotification({
    userId: report.user_id,
    title: `Waste Tracking Update: ${report.tracking_id}`,
    message: `Your item "${report.item_name}" is now marked as: ${stage}.`,
    type: stage === 'Recycled' ? 'success' : 'info',
    link: `/tracker?id=${report.tracking_id}`
  });

  logActivity(req.user.id, 'WASTE_STAGE_UPDATED', 'waste_report', report.tracking_id, `Stage -> ${stage}`);
  return res.json({ message: `Status updated to ${stage}`, tracking_id: report.tracking_id });
});

export default router;
