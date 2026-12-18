import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { authenticate, requireRole, logActivity, createNotification } from '../middleware/auth.js';

const router = Router();

// Create a waste collection request
router.post('/', authenticate, (req, res) => {
  try {
    const {
      waste_report_id = null,
      category_slug,
      estimated_weight_kg = 2.0,
      pickup_address,
      neighborhood = '',
      latitude = null,
      longitude = null,
      preferred_date,
      time_slot = '09:00 AM - 12:00 PM'
    } = req.body;

    if (!category_slug || !pickup_address || !preferred_date) {
      return res.status(400).json({ error: 'Category, pickup address, and preferred date are required.' });
    }

    const requestCode = `SR-COL-${crypto.randomInt(10000, 99999)}`;
    const result = db.prepare(`
      INSERT INTO collection_requests (
        request_code, user_id, waste_report_id, category_slug, estimated_weight_kg,
        pickup_address, neighborhood, latitude, longitude, preferred_date, time_slot, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested')
    `).run(
      requestCode, req.user.id, waste_report_id, category_slug, Number(estimated_weight_kg) || 2.0,
      pickup_address.trim(), neighborhood, latitude, longitude, preferred_date, time_slot
    );

    if (waste_report_id) {
      db.prepare(`UPDATE waste_reports SET status = 'Collection Requested', updated_at = datetime('now') WHERE id = ?`).run(waste_report_id);
      db.prepare(`
        INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes)
        VALUES (?, 'Collection Requested', ?, ?, ?)
      `).run(waste_report_id, req.user.id, req.user.role, `Pickup requested (${requestCode}) for ${preferred_date}.`);
    }

    createNotification({
      targetRole: 'admin',
      title: `New Pickup Request: ${requestCode}`,
      message: `${category_slug} pickup requested at ${pickup_address} for ${preferred_date}.`,
      type: 'info',
      link: '/collections'
    });

    logActivity(req.user.id, 'COLLECTION_REQUESTED', 'collection_request', requestCode, pickup_address);
    const created = db.prepare(`SELECT * FROM collection_requests WHERE id = ?`).get(result.lastInsertRowid);
    return res.status(201).json({ collection: created });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create collection request: ' + err.message });
  }
});

// List collection requests (role-scoped)
router.get('/', authenticate, (req, res) => {
  let sql = `
    SELECT cr.*, wc.name AS category_name, u.name AS requester_name, u.phone AS requester_phone,
           w.name AS worker_name, f.name AS facility_name
    FROM collection_requests cr
    JOIN waste_categories wc ON wc.slug = cr.category_slug
    JOIN users u ON u.id = cr.user_id
    LEFT JOIN users w ON w.id = cr.worker_id
    LEFT JOIN recycling_facilities f ON f.id = cr.facility_id
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'public_user') {
    sql += ` AND cr.user_id = ?`;
    params.push(req.user.id);
  } else if (req.user.role === 'collection_worker') {
    sql += ` AND (cr.worker_id = ? OR cr.status = 'Requested')`;
    params.push(req.user.id);
  } else if (req.user.role === 'facility_manager') {
    sql += ` AND (f.manager_user_id = ? OR cr.status IN ('Collected', 'Delivered to Facility'))`;
    params.push(req.user.id);
  }

  sql += ` ORDER BY cr.preferred_date ASC, cr.created_at DESC`;
  const collections = db.prepare(sql).all(...params);
  return res.json({ collections });
});

// Update collection status / assign worker / deliver to facility
router.patch('/:id', authenticate, (req, res) => {
  const { id } = req.params;
  const { status, worker_id, facility_id, worker_notes } = req.body;

  const existing = db.prepare(`SELECT * FROM collection_requests WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Collection request not found.' });

  if (req.user.role === 'public_user') {
    if (existing.user_id !== req.user.id || status !== 'Cancelled') {
      return res.status(403).json({ error: 'You can only cancel your own pending pickup requests.' });
    }
  }

  const nextWorker = worker_id !== undefined ? worker_id : (req.user.role === 'collection_worker' && !existing.worker_id ? req.user.id : existing.worker_id);
  const nextFacility = facility_id !== undefined ? facility_id : existing.facility_id;
  const nextStatus = status || existing.status;
  const nextNotes = worker_notes !== undefined ? worker_notes : existing.worker_notes;

  db.prepare(`
    UPDATE collection_requests
    SET status = ?, worker_id = ?, facility_id = ?, worker_notes = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextStatus, nextWorker, nextFacility, nextNotes, id);

  // Sync linked waste report lifecycle (never mark Recycled here; only Worker Assigned / Collected / At Facility)
  if (existing.waste_report_id) {
    let reportStage = null;
    if (nextStatus === 'Assigned') reportStage = 'Worker Assigned';
    else if (nextStatus === 'Collected') reportStage = 'Collected';
    else if (nextStatus === 'Delivered to Facility') reportStage = 'At Facility';

    if (reportStage) {
      db.prepare(`
        UPDATE waste_reports
        SET status = ?, worker_id = ?, facility_id = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(reportStage, nextWorker, nextFacility, existing.waste_report_id);

      db.prepare(`
        INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes)
        VALUES (?, ?, ?, ?, ?)
      `).run(existing.waste_report_id, reportStage, req.user.id, req.user.role, nextNotes || `Collection ${existing.request_code}: ${nextStatus}`);
    }
  }

  if (nextWorker && nextWorker !== existing.worker_id) {
    createNotification({
      userId: nextWorker,
      title: `Pickup Assigned: ${existing.request_code}`,
      message: `Scheduled for ${existing.preferred_date} (${existing.time_slot}) at ${existing.pickup_address}.`,
      type: 'info',
      link: '/collections'
    });
  }

  createNotification({
    userId: existing.user_id,
    title: `Collection ${existing.request_code}: ${nextStatus}`,
    message: `Your waste pickup status is now "${nextStatus}".${nextNotes ? ' Note: ' + nextNotes : ''}`,
    type: nextStatus === 'Collected' || nextStatus === 'Delivered to Facility' ? 'success' : 'info',
    link: '/collections'
  });

  logActivity(req.user.id, 'COLLECTION_UPDATED', 'collection_request', existing.request_code, `Status -> ${nextStatus}`);
  const updated = db.prepare(`SELECT * FROM collection_requests WHERE id = ?`).get(id);
  return res.json({ collection: updated });
});

export default router;
