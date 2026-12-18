import { Router } from 'express';
import { db } from '../db/database.js';
import { authenticate, requireRole, logActivity, createNotification } from '../middleware/auth.js';

const router = Router();

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(2));
}

// Public: Find recycling facilities with optional category, type, verification, and distance calculation
router.get('/', (req, res) => {
  const { category, facility_type, verified_only, lat, lng, search } = req.query;
  let sql = `
    SELECT rf.*, u.name AS manager_name
    FROM recycling_facilities rf
    LEFT JOIN users u ON u.id = rf.manager_user_id
    WHERE 1=1
  `;
  const params = [];

  if (facility_type) {
    sql += ` AND rf.facility_type = ?`;
    params.push(facility_type);
  }
  if (verified_only === 'true') {
    sql += ` AND rf.verification_status = 'Verified'`;
  }
  if (search) {
    sql += ` AND (rf.name LIKE ? OR rf.address LIKE ? OR rf.city LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  let facilities = db.prepare(sql).all(...params).map(f => {
    let accepted = [];
    try {
      accepted = JSON.parse(f.accepted_categories || '[]');
    } catch {
      accepted = [];
    }
    const distanceKm = (lat && lng) ? haversineKm(Number(lat), Number(lng), f.latitude, f.longitude) : null;
    return { ...f, accepted_categories: accepted, distance_km: distanceKm };
  });

  if (category) {
    facilities = facilities.filter(f => f.accepted_categories.includes(category));
  }

  if (lat && lng) {
    facilities.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
  }

  return res.json({ facilities });
});

// Register a new recycling facility (Facility Manager or Admin)
router.post('/', authenticate, requireRole('facility_manager', 'admin'), (req, res) => {
  const {
    name,
    facility_type,
    address,
    city = 'Bengaluru',
    latitude,
    longitude,
    operating_hours,
    accepted_categories = [],
    phone = '',
    email = ''
  } = req.body;

  if (!name || !facility_type || !address || latitude == null || longitude == null || !operating_hours) {
    return res.status(400).json({ error: 'Name, type, address, coordinates, and operating hours are required.' });
  }

  const verificationStatus = req.user.role === 'admin' ? 'Verified' : 'Pending';
  const result = db.prepare(`
    INSERT INTO recycling_facilities (
      name, facility_type, address, city, latitude, longitude, operating_hours,
      accepted_categories, phone, email, verification_status, manager_user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    name.trim(), facility_type, address.trim(), city.trim(), Number(latitude), Number(longitude),
    operating_hours.trim(), JSON.stringify(accepted_categories), phone, email,
    verificationStatus, req.user.id
  );

  if (verificationStatus === 'Pending') {
    createNotification({
      targetRole: 'admin',
      title: 'New Facility Pending Verification',
      message: `${name.trim()} (${facility_type}) has been submitted for verification.`,
      type: 'warning',
      link: '/admin'
    });
  }

  logActivity(req.user.id, 'FACILITY_CREATED', 'facility', result.lastInsertRowid, name.trim());
  const created = db.prepare(`SELECT * FROM recycling_facilities WHERE id = ?`).get(result.lastInsertRowid);
  return res.status(201).json({ facility: created });
});

// Admin: Verify or reject facility
router.patch('/:id/verify', authenticate, requireRole('admin'), (req, res) => {
  const { id } = req.params;
  const { verification_status } = req.body;
  if (!['Verified', 'Pending', 'Unverified'].includes(verification_status)) {
    return res.status(400).json({ error: 'Invalid verification status.' });
  }

  const fac = db.prepare(`SELECT * FROM recycling_facilities WHERE id = ?`).get(id);
  if (!fac) return res.status(404).json({ error: 'Facility not found.' });

  db.prepare(`UPDATE recycling_facilities SET verification_status = ? WHERE id = ?`).run(verification_status, id);

  if (fac.manager_user_id) {
    createNotification({
      userId: fac.manager_user_id,
      title: `Facility Verification: ${verification_status}`,
      message: `Your facility "${fac.name}" status is now ${verification_status}.`,
      type: verification_status === 'Verified' ? 'success' : 'warning',
      link: '/facilities'
    });
  }

  logActivity(req.user.id, 'FACILITY_VERIFICATION_UPDATED', 'facility', id, `${fac.name} -> ${verification_status}`);
  return res.json({ message: `Facility marked as ${verification_status}` });
});

export default router;
