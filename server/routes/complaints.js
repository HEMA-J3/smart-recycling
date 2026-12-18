import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { authenticate, requireRole, logActivity, createNotification, awardVerifiedPoints } from '../middleware/auth.js';

const router = Router();

export const COMPLAINT_CATEGORIES = [
  'Overflowing garbage bins',
  'Illegal waste dumping',
  'Plastic pollution',
  'Blocked drainage due to waste',
  'Improper waste segregation',
  'Uncollected garbage',
  'Public area cleanliness issues',
  'Other waste-related problems'
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

router.get('/categories', (_req, res) => {
  return res.json({ categories: COMPLAINT_CATEGORIES });
});

// Submit a community waste complaint with automatic duplicate-report detection
router.post('/', authenticate, (req, res) => {
  try {
    const {
      category,
      title,
      description,
      image_url = '',
      location_text,
      latitude = null,
      longitude = null
    } = req.body;

    if (!category || !title || !description || !location_text) {
      return res.status(400).json({ error: 'Category, title, description, and location are required.' });
    }

    // Duplicate detection: look for open complaints in same category within 0.5 km or matching location text
    const openSameCategory = db.prepare(`
      SELECT id, complaint_code, title, location_text, latitude, longitude, status
      FROM complaints
      WHERE category = ? AND status != 'Resolved'
      ORDER BY created_at DESC
    `).all(category);

    let duplicateOf = null;
    const locLower = location_text.trim().toLowerCase();
    for (const c of openSameCategory) {
      if (latitude && longitude && c.latitude && c.longitude) {
        if (haversineKm(Number(latitude), Number(longitude), c.latitude, c.longitude) <= 0.5) {
          duplicateOf = c;
          break;
        }
      } else if (c.location_text.toLowerCase().includes(locLower) || locLower.includes(c.location_text.toLowerCase())) {
        duplicateOf = c;
        break;
      }
    }

    const complaintCode = `SR-CMP-${crypto.randomInt(10000, 99999)}`;
    const result = db.prepare(`
      INSERT INTO complaints (
        complaint_code, user_id, category, title, description, image_url,
        location_text, latitude, longitude, status, duplicate_of_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', ?)
    `).run(
      complaintCode, req.user.id, category, title.trim(), description.trim(), image_url,
      location_text.trim(), latitude, longitude, duplicateOf ? duplicateOf.id : null
    );

    const complaint = db.prepare(`SELECT * FROM complaints WHERE id = ?`).get(result.lastInsertRowid);

    createNotification({
      targetRole: 'admin',
      title: `New Waste Complaint: ${complaintCode}`,
      message: `${category} reported at ${location_text}${duplicateOf ? ` (Possible duplicate of ${duplicateOf.complaint_code})` : ''}.`,
      type: duplicateOf ? 'warning' : 'info',
      link: '/complaints'
    });

    logActivity(req.user.id, 'COMPLAINT_SUBMITTED', 'complaint', complaintCode, title.trim());

    return res.status(201).json({
      complaint,
      possibleDuplicate: duplicateOf
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to submit complaint: ' + err.message });
  }
});

// List complaints (public_user sees own + community map summary; admin/worker see all/assigned)
router.get('/', authenticate, (req, res) => {
  const { scope, status, category } = req.query;
  let sql = `
    SELECT c.*, u.name AS reporter_name, w.name AS assigned_worker_name,
           dup.complaint_code AS duplicate_of_code
    FROM complaints c
    JOIN users u ON u.id = c.user_id
    LEFT JOIN users w ON w.id = c.assigned_worker_id
    LEFT JOIN complaints dup ON dup.id = c.duplicate_of_id
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'public_user' && scope !== 'community') {
    sql += ` AND c.user_id = ?`;
    params.push(req.user.id);
  } else if (req.user.role === 'collection_worker' && scope !== 'all') {
    sql += ` AND (c.assigned_worker_id = ? OR c.status = 'Assigned')`;
    params.push(req.user.id);
  }

  if (status) {
    sql += ` AND c.status = ?`;
    params.push(status);
  }
  if (category) {
    sql += ` AND c.category = ?`;
    params.push(category);
  }

  sql += ` ORDER BY c.created_at DESC`;
  const complaints = db.prepare(sql).all(...params);
  return res.json({ complaints });
});

// Authority / Worker: Update complaint status, assign team/worker, add resolution notes, verify completion
router.patch('/:id', authenticate, requireRole('admin', 'collection_worker'), (req, res) => {
  const { id } = req.params;
  const { status, assigned_team, assigned_worker_id, resolution_notes, verify_completion } = req.body;

  const existing = db.prepare(`SELECT * FROM complaints WHERE id = ?`).get(id);
  if (!existing) return res.status(404).json({ error: 'Complaint not found.' });

  const nextStatus = status || existing.status;
  const nextTeam = assigned_team !== undefined ? assigned_team : existing.assigned_team;
  const nextWorker = assigned_worker_id !== undefined ? assigned_worker_id : existing.assigned_worker_id;
  const nextNotes = resolution_notes !== undefined ? resolution_notes : existing.resolution_notes;
  const verifiedBy = verify_completion && req.user.role === 'admin' ? req.user.id : existing.verified_by;

  db.prepare(`
    UPDATE complaints
    SET status = ?, assigned_team = ?, assigned_worker_id = ?, resolution_notes = ?, verified_by = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextStatus, nextTeam, nextWorker, nextNotes, verifiedBy, id);

  if (nextStatus === 'Resolved' && existing.status !== 'Resolved') {
    awardVerifiedPoints(existing.user_id, 20, `Verified community issue resolved (${existing.complaint_code})`);
  }

  if (nextWorker && nextWorker !== existing.assigned_worker_id) {
    createNotification({
      userId: nextWorker,
      title: `Complaint Assigned: ${existing.complaint_code}`,
      message: `You have been assigned to "${existing.title}" at ${existing.location_text}.`,
      type: 'info',
      link: '/complaints'
    });
  }

  createNotification({
    userId: existing.user_id,
    title: `Complaint ${existing.complaint_code} Updated`,
    message: `Status changed to "${nextStatus}".${nextNotes ? ' Note: ' + nextNotes : ''}`,
    type: nextStatus === 'Resolved' ? 'success' : 'info',
    link: '/complaints'
  });

  logActivity(req.user.id, 'COMPLAINT_UPDATED', 'complaint', existing.complaint_code, `Status -> ${nextStatus}`);
  const updated = db.prepare(`SELECT * FROM complaints WHERE id = ?`).get(id);
  return res.json({ complaint: updated });
});

export default router;
