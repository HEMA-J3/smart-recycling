import { Router } from 'express';
import { db } from '../db/database.js';
import { isDemoMode, loadDemoData, clearDemoData } from '../db/seed.js';
import { authenticate, requireRole, logActivity, createNotification } from '../middleware/auth.js';

const router = Router();

// Admin Dashboard Overview & Analytics
router.get('/overview', authenticate, requireRole('admin'), (_req, res) => {
  const totalUsers = db.prepare(`SELECT COUNT(*) AS c FROM users`).get().c;
  const totalReports = db.prepare(`SELECT COUNT(*) AS c FROM waste_reports`).get().c;
  const totalCollections = db.prepare(`SELECT COUNT(*) AS c FROM collection_requests`).get().c;
  const wasteCollectedKg = db.prepare(`
    SELECT COALESCE(SUM(estimated_weight_kg), 0) AS total
    FROM waste_reports WHERE status IN ('Collected', 'At Facility', 'Recycled', 'Safely Disposed')
  `).get().total;
  const wasteRecycledKg = db.prepare(`
    SELECT COALESCE(SUM(estimated_weight_kg), 0) AS total
    FROM waste_reports WHERE status = 'Recycled'
  `).get().total;
  const pendingComplaints = db.prepare(`SELECT COUNT(*) AS c FROM complaints WHERE status != 'Resolved'`).get().c;
  const resolvedComplaints = db.prepare(`SELECT COUNT(*) AS c FROM complaints WHERE status = 'Resolved'`).get().c;
  const verifiedFacilities = db.prepare(`SELECT COUNT(*) AS c FROM recycling_facilities WHERE verification_status = 'Verified'`).get().c;

  const categoryStats = db.prepare(`
    SELECT wc.name, wc.slug, wc.color_hex, COUNT(wr.id) AS count,
           ROUND(COALESCE(SUM(wr.estimated_weight_kg), 0), 2) AS weight_kg
    FROM waste_categories wc
    LEFT JOIN waste_reports wr ON wr.category_slug = wc.slug
    GROUP BY wc.id
    ORDER BY weight_kg DESC
  `).all();

  const monthlyCollections = db.prepare(`
    SELECT strftime('%Y-%m', created_at) AS month,
           COUNT(*) AS requests,
           ROUND(COALESCE(SUM(estimated_weight_kg), 0), 2) AS total_kg
    FROM collection_requests
    GROUP BY month
    ORDER BY month ASC
    LIMIT 12
  `).all();

  const locationComplaints = db.prepare(`
    SELECT location_text, COUNT(*) AS count
    FROM complaints
    GROUP BY location_text
    ORDER BY count DESC
    LIMIT 8
  `).all();

  const workerPerformance = db.prepare(`
    SELECT u.id, u.name, u.neighborhood,
           COUNT(cr.id) AS total_assigned,
           SUM(CASE WHEN cr.status IN ('Collected', 'Delivered to Facility') THEN 1 ELSE 0 END) AS completed_pickups,
           ROUND(COALESCE(SUM(CASE WHEN cr.status IN ('Collected', 'Delivered to Facility') THEN cr.estimated_weight_kg ELSE 0 END), 0), 2) AS collected_kg
    FROM users u
    LEFT JOIN collection_requests cr ON cr.worker_id = u.id
    WHERE u.role = 'collection_worker'
    GROUP BY u.id
    ORDER BY completed_pickups DESC
  `).all();

  return res.json({
    demoMode: isDemoMode(),
    kpis: {
      totalUsers,
      totalReports,
      totalCollections,
      wasteCollectedKg: Number(wasteCollectedKg.toFixed(2)),
      wasteRecycledKg: Number(wasteRecycledKg.toFixed(2)),
      pendingComplaints,
      resolvedComplaints,
      verifiedFacilities
    },
    categoryStats,
    monthlyCollections,
    locationComplaints,
    workerPerformance
  });
});

// List users for Admin management
router.get('/users', authenticate, requireRole('admin'), (_req, res) => {
  const users = db.prepare(`
    SELECT id, name, email, role, phone, neighborhood, organization, points, is_active, is_demo, created_at
    FROM users
    ORDER BY created_at DESC
  `).all();
  return res.json({ users });
});

// List collection workers (for Admin assignment dropdowns)
router.get('/workers', authenticate, requireRole('admin', 'facility_manager'), (_req, res) => {
  const workers = db.prepare(`
    SELECT id, name, email, neighborhood, organization
    FROM users
    WHERE role = 'collection_worker' AND is_active = 1
    ORDER BY name ASC
  `).all();
  return res.json({ workers });
});

// Update user role or active status
router.patch('/users/:id', authenticate, requireRole('admin'), (req, res) => {
  const { id } = req.params;
  const { role, is_active } = req.body;
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const nextRole = role || user.role;
  const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : user.is_active;

  db.prepare(`UPDATE users SET role = ?, is_active = ? WHERE id = ?`).run(nextRole, nextActive, id);
  logActivity(req.user.id, 'ADMIN_USER_UPDATED', 'user', id, `role=${nextRole}, active=${nextActive}`);
  return res.json({ message: 'User updated successfully.' });
});

// System Activity Logs
router.get('/logs', authenticate, requireRole('admin'), (_req, res) => {
  const logs = db.prepare(`
    SELECT al.*, u.name AS actor_name, u.email AS actor_email
    FROM activity_logs al
    LEFT JOIN users u ON u.id = al.user_id
    ORDER BY al.created_at DESC
    LIMIT 100
  `).all();
  return res.json({ logs });
});

// Broadcast community announcement
router.post('/announcements', authenticate, requireRole('admin'), (req, res) => {
  const { title, message, target_role = null } = req.body;
  if (!title || !message) return res.status(400).json({ error: 'Title and message are required.' });

  createNotification({
    userId: null,
    targetRole: target_role || null,
    title: title.trim(),
    message: message.trim(),
    type: 'announcement',
    link: '/dashboard'
  });
  logActivity(req.user.id, 'ANNOUNCEMENT_SENT', 'notification', '', title.trim());
  return res.json({ message: 'Announcement sent to community.' });
});

// Toggle Demonstration Mode (loads or clears clearly-labelled demo records)
router.post('/demo-mode', authenticate, requireRole('admin'), (req, res) => {
  const { enabled } = req.body;
  if (enabled) {
    loadDemoData();
    logActivity(req.user.id, 'DEMO_MODE_ENABLED', 'system', 'demo', 'Loaded demonstration dataset');
    return res.json({ demoMode: true, message: 'Demonstration Mode enabled with clearly labelled sample records.' });
  } else {
    clearDemoData();
    logActivity(req.user.id, 'DEMO_MODE_DISABLED', 'system', 'demo', 'Cleared demonstration dataset');
    return res.json({ demoMode: false, message: 'Demonstration Mode disabled and sample records cleared.' });
  }
});

export default router;
