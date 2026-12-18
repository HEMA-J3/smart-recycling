import { Router } from 'express';
import { db } from '../db/database.js';
import { authenticate, requireRole, logActivity, createNotification } from '../middleware/auth.js';

const router = Router();

const BLOCKED_MARKETPLACE_CATEGORIES = ['batteries', 'biomedical-waste', 'sanitary-waste', 'hazardous-waste'];
const HAZARDOUS_KEYWORDS = ['acid', 'battery', 'batteries', 'syringe', 'needle', 'pesticide', 'solvent', 'bleach', 'chemical', 'medical', 'toxic', 'asbestos', 'paint thinner'];

// --- MODULE 10: CHALLENGES & REWARDS ---

router.get('/challenges', authenticate, (req, res) => {
  const challenges = db.prepare(`
    SELECT c.*,
           (SELECT COUNT(*) FROM challenge_participants cp WHERE cp.challenge_id = c.id) AS participant_count,
           (SELECT COALESCE(SUM(cp.verified_kg), 0) FROM challenge_participants cp WHERE cp.challenge_id = c.id) AS total_verified_kg,
           EXISTS(SELECT 1 FROM challenge_participants cp WHERE cp.challenge_id = c.id AND cp.user_id = ?) AS is_joined
    FROM challenges c
    ORDER BY c.status ASC, c.end_date ASC
  `).all(req.user.id);

  const leaderboard = db.prepare(`
    SELECT u.id, u.name, u.neighborhood, u.organization, u.points,
           (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = u.id) AS badge_count
    FROM users u
    WHERE u.is_active = 1
    ORDER BY u.points DESC, u.name ASC
    LIMIT 15
  `).all();

  const badges = db.prepare(`SELECT * FROM badges ORDER BY min_points ASC`).all();
  const myBadges = db.prepare(`SELECT badge_id, awarded_at FROM user_badges WHERE user_id = ?`).all(req.user.id);

  return res.json({ challenges, leaderboard, badges, myBadges });
});

router.post('/challenges', authenticate, requireRole('admin', 'facility_manager'), (req, res) => {
  const { title, description, challenge_type, target_kg = 100, reward_points = 50, start_date, end_date, organization = 'Community Initiative' } = req.body;
  if (!title || !description || !challenge_type || !start_date || !end_date) {
    return res.status(400).json({ error: 'All challenge fields are required.' });
  }

  const result = db.prepare(`
    INSERT INTO challenges (title, description, challenge_type, target_kg, reward_points, start_date, end_date, organization, status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?)
  `).run(title.trim(), description.trim(), challenge_type, Number(target_kg), Number(reward_points), start_date, end_date, organization, req.user.id);

  createNotification({
    targetRole: 'public_user',
    title: `New Recycling Challenge: ${title.trim()}`,
    message: `${challenge_type} campaign started! Target: ${target_kg} kg. Earn ${reward_points} verified points.`,
    type: 'success',
    link: '/challenges'
  });

  logActivity(req.user.id, 'CHALLENGE_CREATED', 'challenge', result.lastInsertRowid, title.trim());
  const challenge = db.prepare(`SELECT * FROM challenges WHERE id = ?`).get(result.lastInsertRowid);
  return res.status(201).json({ challenge });
});

router.post('/challenges/:id/join', authenticate, (req, res) => {
  const { id } = req.params;
  const ch = db.prepare(`SELECT * FROM challenges WHERE id = ?`).get(id);
  if (!ch) return res.status(404).json({ error: 'Challenge not found.' });

  const existing = db.prepare(`SELECT id FROM challenge_participants WHERE challenge_id = ? AND user_id = ?`).get(id, req.user.id);
  if (existing) {
    return res.json({ message: 'You have already joined this challenge.' });
  }

  db.prepare(`INSERT INTO challenge_participants (challenge_id, user_id) VALUES (?, ?)`).run(id, req.user.id);
  logActivity(req.user.id, 'CHALLENGE_JOINED', 'challenge', id, ch.title);
  return res.json({ message: `Joined "${ch.title}"!` });
});

// --- MODULE 11: WASTE-TO-VALUE & REUSE MARKETPLACE ---

router.get('/marketplace', authenticate, (req, res) => {
  const { category_slug, listing_type } = req.query;
  let sql = `
    SELECT ml.*, wc.name AS category_name, u.name AS owner_name, u.neighborhood AS owner_neighborhood
    FROM marketplace_listings ml
    JOIN waste_categories wc ON wc.slug = ml.category_slug
    JOIN users u ON u.id = ml.user_id
    WHERE ml.moderation_status = 'Approved'
  `;
  const params = [];
  if (category_slug) {
    sql += ` AND ml.category_slug = ?`;
    params.push(category_slug);
  }
  if (listing_type) {
    sql += ` AND ml.listing_type = ?`;
    params.push(listing_type);
  }
  sql += ` ORDER BY ml.created_at DESC`;

  const listings = db.prepare(sql).all(...params);
  return res.json({ listings });
});

router.post('/marketplace', authenticate, (req, res) => {
  const { title, description, category_slug, quantity_text, listing_type = 'Offer', location_text, contact_info, image_url = '' } = req.body;
  if (!title || !description || !category_slug || !quantity_text || !location_text || !contact_info) {
    return res.status(400).json({ error: 'All listing fields are required.' });
  }

  // Hazardous & unsafe material moderation check
  if (BLOCKED_MARKETPLACE_CATEGORIES.includes(category_slug)) {
    return res.status(400).json({
      error: `Safety Policy: "${category_slug}" items cannot be listed on the peer-to-peer Reuse Marketplace. Please use the Disposal Guide or schedule an authorized hazardous/special collection.`
    });
  }

  const combinedText = `${title} ${description}`.toLowerCase();
  const flaggedKeyword = HAZARDOUS_KEYWORDS.find(kw => combinedText.includes(kw));
  if (flaggedKeyword) {
    return res.status(400).json({
      error: `Safety Moderation Blocked: Listing mentions potentially hazardous material ("${flaggedKeyword}"). Hazardous items must go through certified disposal channels.`
    });
  }

  const result = db.prepare(`
    INSERT INTO marketplace_listings (
      user_id, title, description, category_slug, quantity_text, listing_type,
      location_text, contact_info, image_url, moderation_status, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Approved', 'Available')
  `).run(req.user.id, title.trim(), description.trim(), category_slug, quantity_text.trim(), listing_type, location_text.trim(), contact_info.trim(), image_url);

  logActivity(req.user.id, 'MARKETPLACE_LISTED', 'marketplace', result.lastInsertRowid, title.trim());
  const listing = db.prepare(`SELECT * FROM marketplace_listings WHERE id = ?`).get(result.lastInsertRowid);
  return res.status(201).json({ listing });
});

router.patch('/marketplace/:id/claim', authenticate, (req, res) => {
  const { id } = req.params;
  const listing = db.prepare(`SELECT * FROM marketplace_listings WHERE id = ?`).get(id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.status !== 'Available') return res.status(400).json({ error: 'This item is no longer available.' });

  db.prepare(`UPDATE marketplace_listings SET status = 'Claimed' WHERE id = ?`).run(id);
  createNotification({
    userId: listing.user_id,
    title: 'Reuse Listing Claimed!',
    message: `${req.user.name} expressed interest / claimed "${listing.title}". Contact: ${req.user.email}`,
    type: 'success',
    link: '/marketplace'
  });

  logActivity(req.user.id, 'MARKETPLACE_CLAIMED', 'marketplace', id, listing.title);
  return res.json({ message: 'Item claimed! The owner has been notified.' });
});

export default router;
