import { Router } from 'express';
import { db } from '../db/database.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, (req, res) => {
  const notifications = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ? OR (user_id IS NULL AND (target_role IS NULL OR target_role = ?))
    ORDER BY created_at DESC
    LIMIT 40
  `).all(req.user.id, req.user.role);

  const unreadCount = notifications.filter(n => !n.is_read).length;
  return res.json({ notifications, unreadCount });
});

router.patch('/:id/read', authenticate, (req, res) => {
  db.prepare(`
    UPDATE notifications SET is_read = 1
    WHERE id = ? AND (user_id = ? OR (user_id IS NULL AND (target_role IS NULL OR target_role = ?)))
  `).run(req.params.id, req.user.id, req.user.role);
  return res.json({ ok: true });
});

router.post('/read-all', authenticate, (req, res) => {
  db.prepare(`
    UPDATE notifications SET is_read = 1
    WHERE user_id = ? OR (user_id IS NULL AND (target_role IS NULL OR target_role = ?))
  `).run(req.user.id, req.user.role);
  return res.json({ ok: true });
});

export default router;
