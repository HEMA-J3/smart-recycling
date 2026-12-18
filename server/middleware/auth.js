import jwt from 'jsonwebtoken';
import { db } from '../db/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'smart-recycling-local-dev-secret-2026-change-in-prod';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare(`SELECT id, name, email, role, phone, address, neighborhood, organization, points, is_active, is_demo, created_at FROM users WHERE id = ?`).get(payload.id);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Account inactive or not found' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
      const user = db.prepare(`SELECT id, name, email, role, points, is_active FROM users WHERE id = ?`).get(payload.id);
      if (user && user.is_active) req.user = user;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role permissions' });
    }
    next();
  };
}

export function logActivity(userId, action, entityType = '', entityId = '', details = '') {
  try {
    db.prepare(`
      INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId || null, action, entityType, String(entityId || ''), details);
  } catch (err) {
    console.error('Failed to log activity:', err.message);
  }
}

export function createNotification({ userId = null, targetRole = null, title, message, type = 'info', link = '' }) {
  try {
    db.prepare(`
      INSERT INTO notifications (user_id, target_role, title, message, type, link)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, targetRole, title, message, type, link);
  } catch (err) {
    console.error('Failed to create notification:', err.message);
  }
}

export function awardVerifiedPoints(userId, pointsToAdd, reason = '') {
  if (!userId || pointsToAdd <= 0) return;
  db.prepare(`UPDATE users SET points = points + ? WHERE id = ?`).run(pointsToAdd, userId);
  const user = db.prepare(`SELECT points FROM users WHERE id = ?`).get(userId);
  if (user) {
    const eligibleBadges = db.prepare(`SELECT id, name FROM badges WHERE min_points <= ?`).all(user.points);
    const insertBadge = db.prepare(`INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)`);
    for (const b of eligibleBadges) {
      const res = insertBadge.run(userId, b.id);
      if (res.changes > 0) {
        createNotification({
          userId,
          title: `New Badge Unlocked: ${b.name}!`,
          message: `You earned the ${b.name} badge for reaching ${user.points} verified points.`,
          type: 'success',
          link: '/challenges'
        });
      }
    }
  }
  logActivity(userId, 'POINTS_AWARDED', 'user', userId, `+${pointsToAdd} pts: ${reason}`);
}
