import bcrypt from 'bcryptjs';
import { db } from './database.js';

export const WASTE_CATEGORIES = [
  {
    slug: 'food-organic',
    name: 'Food and Organic Waste',
    description: 'Kitchen scraps, vegetable peels, fruit waste, garden trimmings, coffee grounds, and biodegradable leftovers.',
    disposal_type: 'Compostable',
    segregation_method: 'Separate into a green wet-waste bin without plastic liners or foil.',
    reuse_possibilities: 'Home composting, vermicomposting, or community biogas generation to create nutrient-rich soil.',
    recycling_instructions: 'Drain excess liquids and place in an aerated compost bin or municipal wet-waste collection.',
    safety_precautions: 'Avoid composting meat, dairy, or oily cooked foods in open backyard bins to prevent pests and odors.',
    disposal_recommendations: 'Hand over daily to wet-waste collection or process in a home/community composter.',
    co2_factor_kg_per_kg: 0.65,
    color_hex: '#16a34a',
    icon_name: 'Leaf'
  },
  {
    slug: 'plastic',
    name: 'Plastic',
    description: 'PET bottles, HDPE containers, food packaging, wrappers, jugs, and clean rigid plastics.',
    disposal_type: 'Recyclable',
    segregation_method: 'Rinse clean, dry thoroughly, flatten bottles, and place in the blue dry-waste bin.',
    reuse_possibilities: 'Refillable storage containers, planter pots, eco-bricks for non-recyclable multilayer wrappers.',
    recycling_instructions: 'Check resin code (1-7). PET (#1) and HDPE (#2) are widely recycled; keep caps on or separate per local facility.',
    safety_precautions: 'Never burn plastic waste; burning releases toxic dioxins and furans.',
    disposal_recommendations: 'Send clean dry plastics to a Material Recovery Facility (MRF) or authorized dry-waste center.',
    co2_factor_kg_per_kg: 1.5,
    color_hex: '#2563eb',
    icon_name: 'Package'
  },
  {
    slug: 'paper-cardboard',
    name: 'Paper and Cardboard',
    description: 'Newspapers, office paper, corrugated boxes, magazines, paper bags, and clean cartons.',
    disposal_type: 'Recyclable',
    segregation_method: 'Keep completely dry and clean; flatten cardboard boxes and bundle newspapers.',
    reuse_possibilities: 'Packing material, craft paper, shredded paper as brown carbon material for composting.',
    recycling_instructions: 'Remove plastic tape, staples, and waxed/food-stained sections before placing in dry recycling.',
    safety_precautions: 'Oil-soaked pizza boxes or wet paper cannot be pulped and should be composted or disposed of separately.',
    disposal_recommendations: 'Drop off at local paper recyclers, kabadiwalas, or dry-waste collection drives.',
    co2_factor_kg_per_kg: 1.1,
    color_hex: '#d97706',
    icon_name: 'FileText'
  },
  {
    slug: 'glass',
    name: 'Glass',
    description: 'Glass bottles, jars, beverage containers, and unbroken household glassware.',
    disposal_type: 'Recyclable',
    segregation_method: 'Rinse jars and bottles, remove metal lids, and store in a rigid crate separate from paper.',
    reuse_possibilities: 'Food storage jars, decorative vases, spice containers.',
    recycling_instructions: 'Sort by color if requested by your local facility. Do not mix broken window panes or mirrors with bottle glass.',
    safety_precautions: 'Wrap broken glass securely in thick newspaper or cardboard and label "Broken Glass" to protect collection workers.',
    disposal_recommendations: 'Deliver to glass-accepting dry-waste centers or request a dry-waste pickup.',
    co2_factor_kg_per_kg: 0.35,
    color_hex: '#0891b2',
    icon_name: 'Wine'
  },
  {
    slug: 'metal',
    name: 'Metal',
    description: 'Aluminum beverage cans, tin food cans, steel scrap, foil trays, and clean metal utensils.',
    disposal_type: 'Recyclable',
    segregation_method: 'Empty and rinse cans, crush aluminum cans to save space, and place in dry recyclables.',
    reuse_possibilities: 'Tin cans as pen holders or planters; scrap metal sold to authorized scrap dealers.',
    recycling_instructions: 'Keep free of food residue. Pressurized aerosol cans must be completely empty before disposal.',
    safety_precautions: 'Watch for sharp edges on opened tin cans; wear gloves when handling scrap metal.',
    disposal_recommendations: 'Send to authorized metal recycling facilities or dry-waste collection points.',
    co2_factor_kg_per_kg: 4.0,
    color_hex: '#475569',
    icon_name: 'Wrench'
  },
  {
    slug: 'electronic-waste',
    name: 'Electronic Waste',
    description: 'Old smartphones, laptops, chargers, cables, circuit boards, LED bulbs, and small appliances.',
    disposal_type: 'Special Disposal',
    segregation_method: 'Never mix with household wet or dry trash. Store in a dry box away from moisture.',
    reuse_possibilities: 'Donate working electronics to schools/NGOs or refurbish components via certified repair centers.',
    recycling_instructions: 'Wipe personal data before handover. Deliver to an authorized e-waste recycler for precious metal recovery.',
    safety_precautions: 'Contains lead, mercury, and cadmium. Never crush screens or burn circuit boards.',
    disposal_recommendations: 'Use certified e-waste collection centers or schedule a specialized e-waste pickup.',
    co2_factor_kg_per_kg: 3.2,
    color_hex: '#7c3aed',
    icon_name: 'Cpu'
  },
  {
    slug: 'batteries',
    name: 'Batteries',
    description: 'Lithium-ion cells, alkaline AA/AAA batteries, power banks, button cells, and inverter/lead-acid batteries.',
    disposal_type: 'Hazardous',
    segregation_method: 'Keep separate in a non-conductive container. Tape the terminals of lithium-ion batteries.',
    reuse_possibilities: 'Switch to rechargeable batteries to reduce single-use battery waste.',
    recycling_instructions: 'Must be processed at specialized battery recycling plants to recover lithium, cobalt, and lead safely.',
    safety_precautions: 'High fire risk if punctured or short-circuited! Never throw in regular bins or compactors.',
    disposal_recommendations: 'Drop off at authorized battery collection boxes or certified hazardous/e-waste centers.',
    co2_factor_kg_per_kg: 2.5,
    color_hex: '#dc2626',
    icon_name: 'BatteryCharging'
  },
  {
    slug: 'biomedical-waste',
    name: 'Biomedical Waste',
    description: 'Used syringes, needles, expired medicines, bandages, blood-soaked dressings, and home-care medical items.',
    disposal_type: 'Hazardous',
    segregation_method: 'Place sharps in puncture-proof containers; keep expired medicines in original packaging.',
    reuse_possibilities: 'None. Biomedical waste must never be reused.',
    recycling_instructions: 'Not recyclable through household streams; requires autoclaving or authorized biomedical incineration.',
    safety_precautions: 'Wear disposable gloves. Never throw loose needles into household garbage bags—risk of injury to workers.',
    disposal_recommendations: 'Hand over to pharmacy take-back programs or authorized biomedical waste collection services.',
    co2_factor_kg_per_kg: 0.2,
    color_hex: '#be123c',
    icon_name: 'Stethoscope'
  },
  {
    slug: 'sanitary-waste',
    name: 'Sanitary Waste',
    description: 'Diapers, sanitary napkins, tampons, wet wipes, and personal hygiene disposables.',
    disposal_type: 'Special Disposal',
    segregation_method: 'Wrap securely in newspaper or biodegradable paper, mark with a red dot, and place in a dedicated reject bin.',
    reuse_possibilities: 'Consider reusable cloth pads or menstrual cups to reduce single-use sanitary waste.',
    recycling_instructions: 'Cannot be recycled in standard MRF facilities; requires specialized sanitary waste treatment or incineration.',
    safety_precautions: 'Keep sealed away from wet compostable waste and dry recyclables to avoid contamination.',
    disposal_recommendations: 'Use municipal red-bin / sanitary waste collection channels.',
    co2_factor_kg_per_kg: 0.1,
    color_hex: '#e11d48',
    icon_name: 'ShieldAlert'
  },
  {
    slug: 'hazardous-waste',
    name: 'Hazardous Waste',
    description: 'Paints, solvents, pesticides, motor oil, bleach, chemical cleaners, and fluorescent tube lights.',
    disposal_type: 'Hazardous',
    segregation_method: 'Keep in original, tightly sealed, clearly labeled containers away from children and heat.',
    reuse_possibilities: 'Unopened leftover paint can sometimes be donated to community art or maintenance projects.',
    recycling_instructions: 'Requires specialized chemical neutralization or hazardous waste treatment facilities.',
    safety_precautions: 'Never pour chemicals down drains, toilets, or storm water gutters. Do not mix different chemicals.',
    disposal_recommendations: 'Schedule a hazardous waste collection or take to a certified municipal hazardous waste depot.',
    co2_factor_kg_per_kg: 0.8,
    color_hex: '#b91c1c',
    icon_name: 'AlertTriangle'
  },
  {
    slug: 'construction-waste',
    name: 'Construction Waste',
    description: 'Concrete rubble, bricks, tiles, plaster, wood offcuts, drywall, and renovation debris.',
    disposal_type: 'Special Disposal',
    segregation_method: 'Separate clean wood and metal scrap from inert masonry rubble (bricks, concrete, tiles).',
    reuse_possibilities: 'Crushed concrete as road base aggregate; intact bricks and timber reused in landscaping or repairs.',
    recycling_instructions: 'Inert debris is processed at Construction & Demolition (C&D) recycling plants into recycled aggregates.',
    safety_precautions: 'Wear dust masks and heavy-duty gloves. Watch for asbestos in older building materials.',
    disposal_recommendations: 'Book a specialized C&D waste haulage or deliver to an authorized C&D processing site.',
    co2_factor_kg_per_kg: 0.25,
    color_hex: '#78716c',
    icon_name: 'Hammer'
  },
  {
    slug: 'other-household',
    name: 'Other Household Waste',
    description: 'Worn textiles, old shoes, broken ceramics, composite packaging, and miscellaneous non-hazardous items.',
    disposal_type: 'Reusable',
    segregation_method: 'Separate wearable textiles and usable goods from non-recyclable inert reject items.',
    reuse_possibilities: 'Donate wearable clothes/shoes to charities; repurpose old cotton shirts as cleaning rags.',
    recycling_instructions: 'Textiles can be shredded for industrial insulation; non-recyclable inert items go to sanitary landfill.',
    safety_precautions: 'Ensure items are clean and dry before donating or listing on the Reuse Marketplace.',
    disposal_recommendations: 'List usable items on the Waste-to-Value Marketplace or send true rejects to municipal collection.',
    co2_factor_kg_per_kg: 0.5,
    color_hex: '#64748b',
    icon_name: 'Box'
  }
];

const BADGES = [
  { slug: 'first-step', name: 'Eco Starter', description: 'Earned your first 25 verified sustainability points.', icon: 'Sprout', min_points: 25 },
  { slug: 'recycler-pro', name: 'Community Recycler', description: 'Reached 100 verified points through recycling and reporting.', icon: 'Recycle', min_points: 100 },
  { slug: 'zero-waste-hero', name: 'Zero-Waste Champion', description: 'Reached 250 verified points for sustained environmental impact.', icon: 'Award', min_points: 250 },
  { slug: 'earth-guardian', name: 'Earth Guardian', description: 'Reached 500 verified points leading neighborhood sustainability.', icon: 'Globe', min_points: 500 }
];

export function seedReferenceData() {
  const insertCat = db.prepare(`
    INSERT OR IGNORE INTO waste_categories (
      slug, name, description, disposal_type, segregation_method,
      reuse_possibilities, recycling_instructions, safety_precautions,
      disposal_recommendations, co2_factor_kg_per_kg, color_hex, icon_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const c of WASTE_CATEGORIES) {
    insertCat.run(
      c.slug, c.name, c.description, c.disposal_type, c.segregation_method,
      c.reuse_possibilities, c.recycling_instructions, c.safety_precautions,
      c.disposal_recommendations, c.co2_factor_kg_per_kg, c.color_hex, c.icon_name
    );
  }

  const insertBadge = db.prepare(`
    INSERT OR IGNORE INTO badges (slug, name, description, icon, min_points)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const b of BADGES) {
    insertBadge.run(b.slug, b.name, b.description, b.icon, b.min_points);
  }

  db.prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('demo_mode', 'false')`).run();

  // Ensure at least one default system admin exists so the platform is administrable out of the box
  const adminExists = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();
  if (!adminExists) {
    const hash = bcrypt.hashSync('Admin@123', 10);
    db.prepare(`
      INSERT INTO users (name, email, password_hash, role, neighborhood, organization, points, is_demo)
      VALUES ('System Administrator', 'admin@smartrecycling.org', ?, 'admin', 'Central Ward', 'Smart Recycling Authority', 0, 0)
    `).run(hash);
  }
}

export function isDemoMode() {
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = 'demo_mode'`).get();
  return row?.value === 'true';
}

export function loadDemoData() {
  if (isDemoMode()) return { alreadyLoaded: true };

  const passHash = bcrypt.hashSync('Demo@123', 10);

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, phone, address, neighborhood, organization, points, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  insertUser.run('Aarav Sharma', 'citizen@demo.smartrecycling.org', passHash, 'public_user', '+91-9845011122', '42 Green Park Ave, Indiranagar', 'Indiranagar', 'Household', 145);
  insertUser.run('Kavitha Rao', 'worker@demo.smartrecycling.org', passHash, 'collection_worker', '+91-9845033344', 'Ward 12 Collection Depot', 'Indiranagar', 'Municipal Collection Team A', 90);
  insertUser.run('Rohan Verma', 'facility@demo.smartrecycling.org', passHash, 'facility_manager', '+91-9845055566', 'Plot 18, Peenya Industrial Area', 'Peenya', 'EcoCycle MRF & E-Waste Plant', 120);

  const citizen = db.prepare(`SELECT id FROM users WHERE email = 'citizen@demo.smartrecycling.org'`).get();
  const worker = db.prepare(`SELECT id FROM users WHERE email = 'worker@demo.smartrecycling.org'`).get();
  const facilityMgr = db.prepare(`SELECT id FROM users WHERE email = 'facility@demo.smartrecycling.org'`).get();
  const admin = db.prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`).get();

  const insertFacility = db.prepare(`
    INSERT INTO recycling_facilities (name, facility_type, address, city, latitude, longitude, operating_hours, accepted_categories, phone, email, verification_status, manager_user_id, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const f1 = insertFacility.run(
    'Indiranagar Dry Waste & Plastic MRF',
    'Material Recovery Facility',
    '100 Feet Road, HAL 2nd Stage, Indiranagar',
    'Bengaluru',
    12.9784, 77.6408,
    'Mon-Sat 08:00 AM - 06:00 PM',
    JSON.stringify(['plastic', 'paper-cardboard', 'glass', 'metal', 'other-household']),
    '+91-80-25201122', 'indiranagar@ecocycle.demo', 'Verified', facilityMgr?.id || null
  );
  const f2 = insertFacility.run(
    'Peenya Certified E-Waste & Battery Hub',
    'E-Waste & Battery Specialist',
    'Plot 18, 2nd Phase, Peenya Industrial Area',
    'Bengaluru',
    13.0285, 77.5197,
    'Mon-Fri 09:00 AM - 05:30 PM',
    JSON.stringify(['electronic-waste', 'batteries', 'metal']),
    '+91-80-28394455', 'ewaste@ecocycle.demo', 'Verified', facilityMgr?.id || null
  );
  insertFacility.run(
    'Koramangala Community Composting & Organic Park',
    'Composting & Biogas Center',
    '3rd Block, Koramangala',
    'Bengaluru',
    12.9279, 77.6271,
    'Daily 07:00 AM - 07:00 PM',
    JSON.stringify(['food-organic']),
    '+91-80-25537788', 'compost@koramangala.demo', 'Verified', null
  );
  insertFacility.run(
    'Whitefield Construction & Hazardous Drop-off',
    'C&D and Special Waste Center',
    'ITPL Main Road, Whitefield',
    'Bengaluru',
    12.9698, 77.7500,
    'Mon-Sat 08:30 AM - 04:30 PM',
    JSON.stringify(['construction-waste', 'hazardous-waste', 'glass']),
    '+91-80-28459900', 'whitefield@waste.demo', 'Pending', null
  );

  // Demo waste reports with full tracking
  const insertReport = db.prepare(`
    INSERT INTO waste_reports (tracking_id, user_id, category_slug, item_name, estimated_weight_kg, ai_confidence, ai_verified_by_user, status, location_text, latitude, longitude, facility_id, worker_id, notes, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now', ?))
  `);

  const r1 = insertReport.run('SR-TRK-1001', citizen.id, 'plastic', 'PET Water Bottles (Bundle)', 4.5, 0.94, 'Recycled', 'Indiranagar 12th Main', 12.9716, 77.6412, f1.lastInsertRowid, worker.id, 'Sorted and baled at Indiranagar MRF.', '-18 days');
  const r2 = insertReport.run('SR-TRK-1002', citizen.id, 'electronic-waste', 'Old Laptop & Chargers', 3.2, 0.91, 'At Facility', 'Indiranagar 12th Main', 12.9716, 77.6412, f2.lastInsertRowid, worker.id, 'Received at Peenya E-Waste Hub for dismantling.', '-6 days');
  const r3 = insertReport.run('SR-TRK-1003', citizen.id, 'paper-cardboard', 'Corrugated Moving Boxes', 6.0, 0.89, 'Collected', 'Indiranagar 12th Main', 12.9716, 77.6412, f1.lastInsertRowid, worker.id, 'Picked up by Collection Team A.', '-2 days');
  insertReport.run('SR-TRK-1004', citizen.id, 'batteries', 'Used AA & Lithium Power Bank', 0.8, 0.96, 'Collection Requested', 'Indiranagar 12th Main', 12.9716, 77.6412, null, null, 'Terminals taped safely for pickup.', '-1 days');

  const insertEvent = db.prepare(`
    INSERT INTO waste_tracking_events (waste_report_id, stage, actor_id, actor_role, notes, created_at)
    VALUES (?, ?, ?, ?, ?, datetime('now', ?))
  `);
  insertEvent.run(r1.lastInsertRowid, 'Identified', citizen.id, 'public_user', 'Waste categorized as Plastic (PET Bottles).', '-18 days');
  insertEvent.run(r1.lastInsertRowid, 'Collected', worker.id, 'collection_worker', 'Collected from Indiranagar 12th Main.', '-17 days');
  insertEvent.run(r1.lastInsertRowid, 'At Facility', facilityMgr.id, 'facility_manager', 'Weighed and verified at Indiranagar MRF (4.5 kg).', '-16 days');
  insertEvent.run(r1.lastInsertRowid, 'Recycled', facilityMgr.id, 'facility_manager', 'Processed into recycled PET flakes.', '-14 days');

  insertEvent.run(r2.lastInsertRowid, 'Identified', citizen.id, 'public_user', 'Old laptop & chargers logged.', '-6 days');
  insertEvent.run(r2.lastInsertRowid, 'Collected', worker.id, 'collection_worker', 'Safely collected in e-waste crate.', '-4 days');
  insertEvent.run(r2.lastInsertRowid, 'At Facility', facilityMgr.id, 'facility_manager', 'Logged into Peenya E-Waste Hub.', '-3 days');

  insertEvent.run(r3.lastInsertRowid, 'Identified', citizen.id, 'public_user', '6 kg cardboard boxes logged.', '-2 days');
  insertEvent.run(r3.lastInsertRowid, 'Collected', worker.id, 'collection_worker', 'Collected and en route to MRF.', '-1 days');

  // Demo collection requests
  const insertCol = db.prepare(`
    INSERT INTO collection_requests (request_code, user_id, waste_report_id, category_slug, estimated_weight_kg, pickup_address, neighborhood, latitude, longitude, preferred_date, time_slot, status, worker_id, facility_id, worker_notes, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, date('now', ?), ?, ?, ?, ?, ?, 1)
  `);
  insertCol.run('SR-COL-2001', citizen.id, r3.lastInsertRowid, 'paper-cardboard', 6.0, '42 Green Park Ave, Indiranagar', 'Indiranagar', 12.9716, 77.6412, '-1 day', '09:00 AM - 12:00 PM', 'Collected', worker.id, f1.lastInsertRowid, 'Picked up cleanly.', );
  insertCol.run('SR-COL-2002', citizen.id, null, 'batteries', 0.8, '42 Green Park Ave, Indiranagar', 'Indiranagar', 12.9716, 77.6412, '+1 day', '02:00 PM - 05:00 PM', 'Assigned', worker.id, f2.lastInsertRowid, 'Scheduled for hazardous box pickup.');

  // Demo community complaints
  const insertComplaint = db.prepare(`
    INSERT INTO complaints (complaint_code, user_id, category, title, description, location_text, latitude, longitude, status, assigned_team, assigned_worker_id, resolution_notes, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now', ?))
  `);
  insertComplaint.run('SR-CMP-3001', citizen.id, 'Overflowing garbage bins', 'Overflowing street bin near Metro Station', 'Public dual-bin at 100ft Rd corner has been overflowing since morning.', '100 Feet Road, Indiranagar', 12.9782, 77.6405, 'In Progress', 'Municipal Collection Team A', worker.id, 'Team dispatched with compactor van.', '-2 days');
  insertComplaint.run('SR-CMP-3002', citizen.id, 'Blocked drainage due to waste', 'Plastic bottles blocking storm drain', 'Heavy accumulation of single-use plastic in stormwater grate.', '80 Feet Road, Koramangala', 12.9352, 77.6245, 'Resolved', 'Ward Cleanup Squad', worker.id, 'Drain cleared and 14 kg plastic sent to MRF.', '-10 days');

  // Demo challenges
  const insertChallenge = db.prepare(`
    INSERT INTO challenges (title, description, challenge_type, target_kg, reward_points, start_date, end_date, organization, status, created_by, is_demo)
    VALUES (?, ?, ?, ?, ?, date('now', '-10 days'), date('now', '+20 days'), ?, 'Active', ?, 1)
  `);
  const ch1 = insertChallenge.run('Indiranagar Plastic-Free Month', 'Divert household plastic packaging and bottles to verified MRFs.', 'Plastic-Free', 500, 100, 'Indiranagar RWA', admin?.id || citizen.id);
  insertChallenge.run('Community E-Waste Collection Drive', 'Safely collect old cables, chargers, phones, and batteries.', 'E-Waste Drive', 200, 150, 'Smart Recycling Authority', admin?.id || citizen.id);
  db.prepare(`INSERT OR IGNORE INTO challenge_participants (challenge_id, user_id, verified_kg) VALUES (?, ?, 10.5)`).run(ch1.lastInsertRowid, citizen.id);

  // Demo marketplace listings
  const insertListing = db.prepare(`
    INSERT INTO marketplace_listings (user_id, title, description, category_slug, quantity_text, listing_type, location_text, contact_info, moderation_status, status, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Approved', 'Available', 1)
  `);
  insertListing.run(citizen.id, '15 Clean Cardboard Moving Boxes', 'Sturdy medium-sized moving boxes, flattened and dry. Great for shifting or storage.', 'paper-cardboard', '15 boxes', 'Offer', 'Indiranagar, Bengaluru', 'citizen@demo.smartrecycling.org',);
  insertListing.run(citizen.id, 'Glass Mason Jars for Upcycling', '10 clean 500ml glass jars with lids, ideal for pantry storage or DIY planters.', 'glass', '10 jars', 'Offer', 'Indiranagar, Bengaluru', 'citizen@demo.smartrecycling.org');

  db.prepare(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('demo_mode', 'true')`).run();
  return { alreadyLoaded: false };
}

export function clearDemoData() {
  db.exec(`
    DELETE FROM waste_tracking_events WHERE waste_report_id IN (SELECT id FROM waste_reports WHERE is_demo = 1);
    DELETE FROM collection_requests WHERE is_demo = 1;
    DELETE FROM waste_reports WHERE is_demo = 1;
    DELETE FROM complaints WHERE is_demo = 1;
    DELETE FROM challenge_participants WHERE challenge_id IN (SELECT id FROM challenges WHERE is_demo = 1);
    DELETE FROM challenges WHERE is_demo = 1;
    DELETE FROM marketplace_listings WHERE is_demo = 1;
    DELETE FROM recycling_facilities WHERE is_demo = 1;
    DELETE FROM users WHERE is_demo = 1;
  `);
  db.prepare(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('demo_mode', 'false')`).run();
}
