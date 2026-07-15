/**
 * Collabizil option catalogs — shared by the server engine and the client UI.
 * This module is import-safe on the client: it contains NO SDK/server code.
 */

export const LANGUAGES = [
  { code: 'auto', label: 'Auto-detect' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'nl', label: 'Dutch' },
  { code: 'it', label: 'Italian' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'zh', label: 'Chinese (Simplified)' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ru', label: 'Russian' },
  { code: 'tr', label: 'Turkish' },
  { code: 'pl', label: 'Polish' },
  { code: 'id', label: 'Indonesian' },
  { code: 'vi', label: 'Vietnamese' },
];

// "Region" lets the same language be tuned for different markets/cultures.
export const REGIONS = [
  { code: 'default', label: 'Default / neutral' },
  { code: 'us', label: 'United States' },
  { code: 'uk', label: 'United Kingdom' },
  { code: 'latam', label: 'Latin America' },
  { code: 'iberia', label: 'Spain / Iberia' },
  { code: 'dach', label: 'Germany / DACH' },
  { code: 'brazil', label: 'Brazil' },
  { code: 'japan', label: 'Japan' },
  { code: 'korea', label: 'Korea' },
  { code: 'gulf', label: 'Gulf / GCC' },
  { code: 'india', label: 'India' },
  { code: 'sea', label: 'Southeast Asia' },
];

export const AUDIENCES = [
  { code: 'executive', label: 'Executives / C-suite' },
  { code: 'manager', label: 'Managers / team leads' },
  { code: 'engineer', label: 'Engineers / technical' },
  { code: 'sales', label: 'Sales / partners' },
  { code: 'customer', label: 'Customers / end users' },
  { code: 'operations', label: 'Operations / frontline staff' },
  { code: 'legal', label: 'Legal / compliance' },
  { code: 'newHire', label: 'New hires / onboarding' },
  { code: 'general', label: 'General / mixed' },
];

export const TONES = [
  { code: 'match', label: 'Match the original' },
  { code: 'warm', label: 'Warm & personable' },
  { code: 'direct', label: 'Direct & concise' },
  { code: 'diplomatic', label: 'Diplomatic & tactful' },
  { code: 'authoritative', label: 'Authoritative & confident' },
  { code: 'encouraging', label: 'Encouraging & motivating' },
  { code: 'urgent', label: 'Urgent & action-driving' },
  { code: 'formal', label: 'Formal & professional' },
  { code: 'casual', label: 'Casual & friendly' },
];

export const GOALS = [
  { code: 'inform', label: 'Inform / update' },
  { code: 'instruct', label: 'Instruct / give directions' },
  { code: 'persuade', label: 'Persuade / get buy-in' },
  { code: 'request', label: 'Request / ask for action' },
  { code: 'apologize', label: 'Apologize / repair' },
  { code: 'negotiate', label: 'Negotiate / align' },
  { code: 'announce', label: 'Announce / broadcast' },
];

// formality: 1 (very casual) … 5 (very formal)
// slang: 0 (none) … 3 (rich local idiom)
export const DEFAULTS = {
  sourceLang: 'auto',
  targetLang: 'en',
  region: 'default',
  audience: 'general',
  tone: 'match',
  goal: 'inform',
  formality: 3,
  slang: 1,
  preserveMeaning: true,
};

export function labelFor(list, code) {
  return list.find((x) => x.code === code)?.label || code;
}
