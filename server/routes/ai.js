import { Router } from 'express';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../db/database.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, '..', 'uploads');

const GEMINI_MODELS = ['gemini-flash-lite-latest', 'gemini-3.8-flash', 'gemini-flash-latest'];

function getGeminiKey() {
  return (process.env.GEMINI_API_KEY || '').trim();
}

/**
 * Sends an HTTPS/1.1 POST request over IPv4 to avoid Node undici HTTP/2 & IPv6 socket drops.
 */
function postJsonIPv4(urlString, bodyObj, timeoutMs) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString);
    const body = JSON.stringify(bodyObj);
    const req = https.request(
      {
        hostname: url.hostname,
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        family: 4,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 502,
            text: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * Calls Gemini generateContent with per-attempt timeout and automatic fallback
 * across Flash models when a model experiences transient 503/429/network drops.
 */
async function callGemini(apiKey, payload, timeoutMs = 20000) {
  let lastStatus = 502;
  let lastErrorText = 'Unable to reach Gemini API.';

  for (const model of GEMINI_MODELS) {
    try {
      const response = await postJsonIPv4(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        payload,
        timeoutMs
      );

      if (response.status >= 200 && response.status < 300) {
        return { ok: true, model, data: JSON.parse(response.text) };
      }

      lastStatus = response.status;
      lastErrorText = response.text;
      console.error(`Gemini ${model} error (${response.status}):`, lastErrorText.slice(0, 300));

      // Retry next model only on transient overload/rate-limit/unavailable errors
      if (![429, 500, 502, 503, 504].includes(response.status)) {
        break;
      }
    } catch (err) {
      lastStatus = 502;
      lastErrorText = err.message || 'Network error';
      console.error(`Gemini ${model} network error:`, err.message, err.cause || '');
    }
  }

  return { ok: false, status: lastStatus, errorText: lastErrorText };
}

router.get('/status', (_req, res) => {
  const key = getGeminiKey();
  return res.json({
    configured: Boolean(key),
    provider: key ? 'Google Gemini Vision & Chat API' : 'None (Local Verification & Knowledge Base Mode)'
  });
});

// Module 3: AI Waste Scanner (real Gemini Vision when configured; honest unconfigured response otherwise)
router.post('/scan-waste', authenticate, async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', imageUrl = '' } = req.body;
    const apiKey = getGeminiKey();
    const categories = db.prepare(`SELECT * FROM waste_categories`).all();

    if (!apiKey) {
      return res.status(200).json({
        aiConfigured: false,
        requiresVerification: true,
        message: 'No AI Vision API key (GEMINI_API_KEY) is configured on the server. Smart Recycling will never simulate or fake image recognition. Please select and verify the waste category below.',
        categories: categories.map(c => ({ slug: c.slug, name: c.name, disposal_type: c.disposal_type }))
      });
    }

    let base64Data = imageBase64;
    let resolvedMime = mimeType;

    if (!base64Data && imageUrl && imageUrl.startsWith('/uploads/')) {
      const filePath = path.join(uploadsDir, path.basename(imageUrl));
      if (fs.existsSync(filePath)) {
        base64Data = fs.readFileSync(filePath).toString('base64');
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.png') resolvedMime = 'image/png';
        else if (ext === '.webp') resolvedMime = 'image/webp';
      }
    }

    if (!base64Data) {
      return res.status(400).json({ error: 'Please capture or upload an image to scan.' });
    }

    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const slugList = categories.map(c => c.slug).join(', ');

    const prompt = `You are a waste classification expert for Smart Recycling. Analyze the image and return ONLY valid JSON with these exact keys:
{
  "detected_item": "short name of the waste item",
  "category_slug": "one of: ${slugList}",
  "confidence": 0.0 to 1.0,
  "uncertain": true or false,
  "handling_tip": "concise safe handling guidance",
  "disposal_summary": "concise recommended disposal method"
}
If the image is blurry, ambiguous, or not waste, set "uncertain": true and confidence < 0.7.`;

    const geminiResult = await callGemini(apiKey, {
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: resolvedMime, data: cleanBase64 } }
          ]
        }
      ],
      generationConfig: { responseMimeType: 'application/json' }
    });

    if (!geminiResult.ok) {
      return res.status(502).json({
        error: 'AI Vision service returned an error. Please verify the category manually.',
        details: geminiResult.errorText.slice(0, 200)
      });
    }

    const data = geminiResult.data;
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);
    const matchedCategory = categories.find(c => c.slug === parsed.category_slug) || categories[categories.length - 1];
    const confidence = Number(parsed.confidence ?? 0.5);
    const uncertain = Boolean(parsed.uncertain) || confidence < 0.75;

    return res.json({
      aiConfigured: true,
      requiresVerification: uncertain,
      prediction: {
        detected_item: parsed.detected_item || 'Unidentified Item',
        category_slug: matchedCategory.slug,
        category_name: matchedCategory.name,
        disposal_type: matchedCategory.disposal_type,
        confidence,
        uncertain,
        handling_tip: parsed.handling_tip || matchedCategory.safety_precautions,
        disposal_summary: parsed.disposal_summary || matchedCategory.disposal_recommendations
      },
      category: matchedCategory
    });
  } catch (err) {
    return res.status(500).json({ error: 'Waste scan failed: ' + err.message });
  }
});

// Module 9: Multilingual AI Waste Assistant (supports any language & script)
router.post('/chat', authenticate, async (req, res) => {
  try {
    const { message, language = 'en', imageBase64 = '' } = req.body;
    if (!message && !imageBase64) {
      return res.status(400).json({ error: 'Please enter a message or attach an image.' });
    }

    const langNames = { en: 'English', kn: 'Kannada (ಕನ್ನಡ)', hi: 'Hindi (हिन्दी)' };
    const fallbackLang = langNames[language] || 'English';
    const apiKey = getGeminiKey();

    const categories = db.prepare(`SELECT slug, name, disposal_type, segregation_method, disposal_recommendations, safety_precautions FROM waste_categories`).all();
    const facilities = db.prepare(`SELECT name, facility_type, address, operating_hours, verification_status FROM recycling_facilities WHERE verification_status = 'Verified' LIMIT 10`).all();

    if (!apiKey) {
      // Honest local knowledge base response (explicitly labelled as Knowledge Base Mode, never faking an LLM)
      const q = (message || '').toLowerCase();
      const matchedCat = categories.find(c =>
        q.includes(c.name.toLowerCase()) ||
        q.includes(c.slug.replace('-', ' ')) ||
        (c.slug === 'plastic' && q.includes('bottle')) ||
        (c.slug === 'electronic-waste' && (q.includes('e-waste') || q.includes('laptop') || q.includes('phone'))) ||
        (c.slug === 'food-organic' && (q.includes('food') || q.includes('compost') || q.includes('organic'))) ||
        (c.slug === 'batteries' && q.includes('battery'))
      );

      let kbReply = '';
      if (matchedCat) {
        kbReply = `[Verified Knowledge Base — Live AI API not configured]\n\nCategory: ${matchedCat.name} (${matchedCat.disposal_type})\nSegregation: ${matchedCat.segregation_method}\nDisposal: ${matchedCat.disposal_recommendations}\nSafety: ${matchedCat.safety_precautions}`;
      } else if (q.includes('facility') || q.includes('center') || q.includes('centre') || q.includes('near')) {
        kbReply = facilities.length > 0
          ? `[Verified Knowledge Base — Live AI API not configured]\n\nVerified Facilities in Database:\n` + facilities.map(f => `• ${f.name} (${f.facility_type}) — ${f.address} | Hours: ${f.operating_hours}`).join('\n')
          : `[Verified Knowledge Base — Live AI API not configured]\n\nNo verified recycling facilities are currently registered in the database. Check the Recycling Centre Finder map or ask an administrator to verify local centres.`;
      } else {
        const localizedNote = {
          en: 'Live AI chat requires GEMINI_API_KEY in server/.env. You can ask about any of our 12 waste categories (e.g., Plastic, E-Waste, Batteries, Food Waste) or "nearby facilities" to search our verified database.',
          kn: 'ಲೈವ್ AI ಚಾಟ್‌ಗೆ server/.env ನಲ್ಲಿ GEMINI_API_KEY ಅಗತ್ಯವಿದೆ. ಪರಿಶೀಲಿಸಿದ ಡೇಟಾಬೇಸ್ ಹುಡುಕಲು Plastic, E-Waste, Batteries, Food Waste ಅಥವಾ "facilities" ಬಗ್ಗೆ ಕೇಳಿ.',
          hi: 'लाइव AI चैट के लिए server/.env में GEMINI_API_KEY आवश्यक है। सत्यापित डेटाबेस खोजने के लिए Plastic, E-Waste, Batteries, Food Waste या "facilities" के बारे में पूछें।'
        };
        kbReply = `[Verified Knowledge Base Mode]\n\n${localizedNote[language] || localizedNote.en}`;
      }

      return res.json({
        aiConfigured: false,
        mode: 'knowledge_base',
        language,
        reply: kbReply
      });
    }

    const systemContext = `You are the Smart Recycling Multilingual Waste Assistant.
Always reply in the exact language and script the user writes in, or the language they explicitly request in their message (e.g., Kannada, Hindi, Tamil, Telugu, Malayalam, Spanish, French, etc.). If they ask in English for another language (e.g., 'in Kannada'), respond entirely in that requested language's native script. If the user sends only an image with no text, reply in ${fallbackLang}.
Keep explanations simple, practical, safe, and complete for ordinary citizens.
Use these verified platform waste categories: ${JSON.stringify(categories.map(c => ({ name: c.name, type: c.disposal_type, segregation: c.segregation_method, disposal: c.disposal_recommendations })))}.
Verified facilities in database: ${JSON.stringify(facilities)}.
Never invent fake facility addresses. If unsure about hazardous waste, advise safety precautions first.`;

    const parts = [{ text: `${systemContext}\n\nUser Question: ${message || 'Please identify and explain how to dispose of the waste in this image.'}` }];
    if (imageBase64) {
      const clean = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      parts.push({ inline_data: { mime_type: 'image/jpeg', data: clean } });
    }

    const geminiResult = await callGemini(
      apiKey,
      {
        contents: [{ parts }],
        generationConfig: { maxOutputTokens: 4096 }
      },
      25000
    );

    if (!geminiResult.ok) {
      return res.status(502).json({
        error: 'AI Assistant could not reach Gemini API.',
        details: geminiResult.errorText.slice(0, 200)
      });
    }

    const data = geminiResult.data;
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Unable to generate a response.';

    return res.json({
      aiConfigured: true,
      mode: 'gemini',
      language,
      reply
    });
  } catch (err) {
    return res.status(500).json({ error: 'Assistant error: ' + err.message });
  }
});

export default router;
