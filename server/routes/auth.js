import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { authenticate, signToken, logActivity, createNotification } from '../middleware/auth.js';

const router = Router();

const ALLOWED_SELF_ROLES = ['public_user', 'collection_worker', 'facility_manager'];

router.post('/register', (req, res) => {
  try {
    const { name, email, password, role = 'public_user', phone = '', address = '', neighborhood = '', organization = '' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const cleanRole = ALLOWED_SELF_ROLES.includes(role) ? role : 'public_user';
    const existing = db.prepare(`SELECT id FROM users WHERE lower(email) = lower(?)`).get(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, phone, address, neighborhood, organization)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name.trim(), email.trim().toLowerCase(), passwordHash, cleanRole, phone, address, neighborhood, organization);

    const user = db.prepare(`SELECT id, name, email, role, phone, address, neighborhood, organization, points, created_at FROM users WHERE id = ?`).get(result.lastInsertRowid);
    const token = signToken(user);

    logActivity(user.id, 'USER_REGISTERED', 'user', user.id, `Registered as ${cleanRole}`);
    createNotification({
      userId: user.id,
      title: 'Welcome to Smart Recycling',
      message: 'Your account is ready. Start by scanning waste, finding a recycling center, or reporting a community issue.',
      type: 'success',
      link: '/dashboard'
    });

    return res.status(201).json({ token, user });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed: ' + err.message });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = db.prepare(`SELECT * FROM users WHERE lower(email) = lower(?)`).get(email.trim());
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const token = signToken(user);
    logActivity(user.id, 'USER_LOGIN', 'user', user.id, 'Signed in');

    const { password_hash: _, reset_token: __, reset_expires: ___, ...safeUser } = user;
    return res.json({ token, user: safeUser });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed: ' + err.message });
  }
});

router.post('/forgot-password', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required.' });

  const user = db.prepare(`SELECT id, email FROM users WHERE lower(email) = lower(?)`).get(email.trim());
  if (!user) {
    return res.json({ message: 'If an account matches that email, a reset code has been generated.' });
  }

  const resetCode = crypto.randomInt(100000, 999999).toString();
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare(`UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?`).run(resetCode, expires, user.id);
  logActivity(user.id, 'PASSWORD_RESET_REQUESTED', 'user', user.id, 'Generated 15-min reset code');

  return res.json({
    message: 'Password reset code generated (valid for 15 minutes).',
    // Local environment has no external SMTP configured; return code for direct verification
    devResetCode: resetCode
  });
});

router.post('/reset-password', (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) {
    return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const user = db.prepare(`SELECT id, reset_token, reset_expires FROM users WHERE lower(email) = lower(?)`).get(email.trim());
  if (!user || user.reset_token !== String(code).trim()) {
    return res.status(400).json({ error: 'Invalid reset code or email.' });
  }
  if (!user.reset_expires || new Date(user.reset_expires) < new Date()) {
    return res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare(`UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?`).run(hash, user.id);
  logActivity(user.id, 'PASSWORD_RESET_COMPLETED', 'user', user.id, 'Password updated');

  return res.json({ message: 'Password updated successfully. You can now sign in.' });
});

router.get('/me', authenticate, (req, res) => {
  const badges = db.prepare(`
    SELECT b.slug, b.name, b.description, b.icon, ub.awarded_at
    FROM user_badges ub
    JOIN badges b ON b.id = ub.badge_id
    WHERE ub.user_id = ?
    ORDER BY ub.awarded_at DESC
  `).all(req.user.id);

  return res.json({ user: req.user, badges });
});

router.put('/profile', authenticate, (req, res) => {
  const { name, phone, address, neighborhood, organization } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name cannot be empty.' });
  }

  db.prepare(`
    UPDATE users
    SET name = ?, phone = ?, address = ?, neighborhood = ?, organization = ?
    WHERE id = ?
  `).run(name.trim(), phone || '', address || '', neighborhood || '', organization || '', req.user.id);

  const updated = db.prepare(`SELECT id, name, email, role, phone, address, neighborhood, organization, points, created_at FROM users WHERE id = ?`).get(req.user.id);
  logActivity(req.user.id, 'PROFILE_UPDATED', 'user', req.user.id, 'Updated profile details');
  return res.json({ user: updated });
});

router.get('/activity', authenticate, (req, res) => {
  const logs = db.prepare(`
    SELECT id, action, entity_type, entity_id, details, created_at
    FROM activity_logs
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).all(req.user.id);
  return res.json({ logs });
});

router.post('/logout', authenticate, (req, res) => {
  logActivity(req.user.id, 'USER_LOGOUT', 'user', req.user.id, 'Signed out');
  return res.json({ message: 'Signed out' });
});

export default router;
