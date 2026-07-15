/**
 * Collabizil — AI adaptation engine.
 *
 * Translates and *adapts* complex business communication across languages and
 * cultures: preserving meaning while re-tuning tone, register, idiom/slang, and
 * instructional framing for a specific audience. This is the core of the
 * platform — everything else is a thin shell around adaptCommunication().
 */
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  LANGUAGES,
  REGIONS,
  AUDIENCES,
  TONES,
  GOALS,
  DEFAULTS,
  labelFor,
} from './collabizil-options.js';

// Re-export catalogs so existing server-side importers keep working.
export { LANGUAGES, REGIONS, AUDIENCES, TONES, GOALS, DEFAULTS, labelFor };

const MOCK = process.env.MOCK_AI === 'true';
const genAI = MOCK ? null : new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const MODEL = 'gemini-2.5-flash';
const MAX_RETRIES = 3;
const BASE_DELAY = 1000;

const SLANG_GUIDANCE = {
  0: 'Use clean, neutral professional language. Avoid idioms and slang entirely so it translates cleanly.',
  1: 'Use natural, native-sounding phrasing. Light, widely-understood idiom is fine where it aids clarity.',
  2: 'Use colloquial, native phrasing and common local idioms so it reads as written by a local, while staying workplace-appropriate.',
  3: 'Lean into authentic local idiom, slang, and cultural references the target audience uses day-to-day, staying workplace-appropriate.',
};

const FORMALITY_GUIDANCE = {
  1: 'Very casual — like messaging a close colleague.',
  2: 'Relaxed and friendly — informal but respectful.',
  3: 'Standard professional register.',
  4: 'Formal and polished — appropriate for external stakeholders.',
  5: 'Highly formal — appropriate for legal, executive, or ceremonial contexts.',
};

// ── JSON parsing helpers ────────────────────────────────────────────────────

function safeParseJSON(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    const stripped = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    const m2 = stripped.match(/\{[\s\S]*\}/);
    if (m2) {
      try {
        return JSON.parse(m2[0]);
      } catch {
        /* fall through */
      }
    }
    return null;
  }
}

async function withRetry(fn, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;
      const isRetryable =
        err.status === 429 ||
        err.status === 500 ||
        err.status === 503 ||
        err.message?.includes('RESOURCE_EXHAUSTED');
      if (!isRetryable) throw err;
      await new Promise((r) => setTimeout(r, BASE_DELAY * Math.pow(2, attempt)));
    }
  }
}

async function generateText(prompt, maxTokens = 4096) {
  const model = genAI.getGenerativeModel({ model: MODEL });
  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.4 },
  });
  return result.response.text();
}

// ── Prompt construction ─────────────────────────────────────────────────────

function buildPrompt(opts) {
  const {
    text,
    sourceLang,
    targetLang,
    region,
    audience,
    tone,
    goal,
    formality,
    slang,
    preserveMeaning,
  } = opts;

  const sourceLabel =
    sourceLang === 'auto' ? 'auto-detect the source language' : labelFor(LANGUAGES, sourceLang);
  const regionLabel = labelFor(REGIONS, region);
  const toneInstruction =
    tone === 'match'
      ? 'Preserve the tone of the original message.'
      : `Shift the tone to be ${labelFor(TONES, tone).toLowerCase()}.`;

  return `You are Collabizil, an expert cross-cultural business communication engine.
Your job is not literal translation — it is *adaptation*. You re-express a message so it
lands with a specific audience in their language and culture: correct meaning, right tone,
native-sounding phrasing, and framing tuned to how that audience actually reads and acts.

=== SOURCE MESSAGE ===
(${sourceLabel})
"""
${text.slice(0, 12000)}
"""

=== ADAPTATION BRIEF ===
- Target language: ${labelFor(LANGUAGES, targetLang)}
- Target market/culture: ${regionLabel}
- Audience: ${labelFor(AUDIENCES, audience)}
- Communication goal: ${labelFor(GOALS, goal)}
- Tone: ${toneInstruction}
- Formality (1 casual … 5 formal): ${formality} — ${FORMALITY_GUIDANCE[formality] || FORMALITY_GUIDANCE[3]}
- Idiom/slang level (0 none … 3 rich): ${slang} — ${SLANG_GUIDANCE[slang] ?? SLANG_GUIDANCE[1]}
- Preserve exact meaning of facts, numbers, names, dates, and commitments: ${preserveMeaning ? 'YES — never alter these' : 'Meaning may be lightly reframed if it improves impact'}

=== HOW TO ADAPT ===
1. Translate meaning, not words. The result must read as if written natively for the audience.
2. Tune tone and register to the audience and goal. An instruction to engineers reads
   differently than the same instruction to executives — adjust directness, detail, and framing.
3. When the goal is "instruct", make steps unambiguous and actionable for this audience.
4. Adapt idiom, metaphors, humor, and politeness norms to the target culture. Never translate
   an idiom literally; replace it with an equivalent that carries the same intent.
5. Respect cultural communication norms (e.g. directness vs. indirectness, hierarchy, honorifics).
6. Keep all facts, numbers, names, dates, and explicit commitments exactly correct.

Return ONLY a JSON object with this exact shape:
{
  "detectedSourceLanguage": "the language you detected or were given",
  "adaptedText": "the fully adapted message in the target language",
  "backTranslation": "a faithful literal English rendering of adaptedText, so the sender can verify meaning was preserved",
  "toneAnalysis": {
    "originalTone": "short description of the source message's tone",
    "adaptedTone": "short description of the tone you produced",
    "register": "one of: very casual, casual, neutral, formal, very formal"
  },
  "nuanceNotes": [
    { "original": "phrase or idea from the source", "adaptation": "how you rendered it", "reason": "the cultural/tonal reason for the choice" }
  ],
  "slangUsed": [
    { "term": "idiom or slang you introduced", "meaning": "what it means / why it fits the audience" }
  ],
  "alternatives": [
    { "label": "e.g. More formal / Shorter / Warmer", "text": "an alternative full rendering" }
  ],
  "audienceTips": ["short, concrete tips for delivering this message to the audience"],
  "confidence": 0
}

Rules:
- "confidence" is an integer 0–100 reflecting how well meaning + tone were preserved.
- Provide 2–5 nuanceNotes covering the most meaningful adaptation decisions.
- If slang level is 0, "slangUsed" must be an empty array.
- Provide 1–3 alternatives. Provide 1–4 audienceTips.
- Output must be valid JSON with no commentary before or after it.`;
}

// ── Mock response (for MOCK_AI=true / no API key) ───────────────────────────

function mockResult(opts) {
  const targetLabel = labelFor(LANGUAGES, opts.targetLang);
  const audienceLabel = labelFor(AUDIENCES, opts.audience);
  const preview = opts.text.trim().replace(/\s+/g, ' ').slice(0, 140);
  return {
    detectedSourceLanguage:
      opts.sourceLang === 'auto' ? 'English (detected)' : labelFor(LANGUAGES, opts.sourceLang),
    adaptedText: `[${targetLabel} • ${audienceLabel}] ${preview}${opts.text.length > 140 ? '…' : ''}`,
    backTranslation: `(Mock) ${preview}`,
    toneAnalysis: {
      originalTone: 'neutral, informational',
      adaptedTone: `${labelFor(TONES, opts.tone).toLowerCase()}, tuned for ${audienceLabel.toLowerCase()}`,
      register: opts.formality >= 4 ? 'formal' : opts.formality <= 2 ? 'casual' : 'neutral',
    },
    nuanceNotes: [
      {
        original: 'the overall framing',
        adaptation: `re-framed for ${audienceLabel.toLowerCase()}`,
        reason: 'Different audiences prioritize different information first.',
      },
      {
        original: 'a common idiom',
        adaptation: 'swapped for a locally understood equivalent',
        reason: 'Literal idiom translation would confuse the target culture.',
      },
    ],
    slangUsed:
      opts.slang > 0
        ? [{ term: 'local turn of phrase', meaning: 'makes the message read as written by a native.' }]
        : [],
    alternatives: [
      { label: 'More formal', text: `(Mock) A more formal rendering of: ${preview}` },
      { label: 'Shorter', text: `(Mock) TL;DR: ${preview.slice(0, 60)}` },
    ],
    audienceTips: [
      `Lead with what ${audienceLabel.toLowerCase()} care about most.`,
      'Confirm understanding by asking a specific follow-up question.',
    ],
    confidence: 82,
    mock: true,
  };
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Adapt a message across language, culture, tone, and audience.
 * @param {object} opts - normalized options (use normalizeOptions first).
 * @returns {Promise<object>} structured adaptation result.
 */
export async function adaptCommunication(opts) {
  if (MOCK) {
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
    return mockResult(opts);
  }

  return withRetry(async () => {
    const raw = await generateText(buildPrompt(opts), 6144);
    const parsed = safeParseJSON(raw);
    if (parsed && parsed.adaptedText) {
      return {
        detectedSourceLanguage: parsed.detectedSourceLanguage || labelFor(LANGUAGES, opts.sourceLang),
        adaptedText: parsed.adaptedText,
        backTranslation: parsed.backTranslation || '',
        toneAnalysis: parsed.toneAnalysis || null,
        nuanceNotes: Array.isArray(parsed.nuanceNotes) ? parsed.nuanceNotes : [],
        slangUsed: Array.isArray(parsed.slangUsed) ? parsed.slangUsed : [],
        alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives : [],
        audienceTips: Array.isArray(parsed.audienceTips) ? parsed.audienceTips : [],
        confidence: Number.isFinite(parsed.confidence) ? parsed.confidence : null,
      };
    }
    // Fallback: model returned prose instead of JSON.
    return {
      detectedSourceLanguage: labelFor(LANGUAGES, opts.sourceLang),
      adaptedText: raw.trim(),
      backTranslation: '',
      toneAnalysis: null,
      nuanceNotes: [],
      slangUsed: [],
      alternatives: [],
      audienceTips: [],
      confidence: null,
    };
  });
}

/**
 * Coerce/validate raw request options into a safe, normalized shape.
 * Throws Error with a user-facing message on invalid input.
 */
export function normalizeOptions(body = {}) {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) throw new Error('No text provided to adapt.');
  if (text.length > 12000) throw new Error('Text is too long (max 12,000 characters).');

  const pick = (list, val, fallback) =>
    list.some((x) => x.code === val) ? val : fallback;
  const clampInt = (val, min, max, fallback) => {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  return {
    text,
    sourceLang: pick(LANGUAGES, body.sourceLang, DEFAULTS.sourceLang),
    targetLang: pick(
      LANGUAGES.filter((l) => l.code !== 'auto'),
      body.targetLang,
      DEFAULTS.targetLang
    ),
    region: pick(REGIONS, body.region, DEFAULTS.region),
    audience: pick(AUDIENCES, body.audience, DEFAULTS.audience),
    tone: pick(TONES, body.tone, DEFAULTS.tone),
    goal: pick(GOALS, body.goal, DEFAULTS.goal),
    formality: clampInt(body.formality, 1, 5, DEFAULTS.formality),
    slang: clampInt(body.slang, 0, 3, DEFAULTS.slang),
    preserveMeaning:
      body.preserveMeaning === undefined ? DEFAULTS.preserveMeaning : Boolean(body.preserveMeaning),
  };
}
