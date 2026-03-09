/**
 * Environment variable validation.
 * Fails fast at startup if required vars are missing.
 */

const required = [
  'DATABASE_URL',
  'AUTH_SECRET',
];

const requiredInProduction = [
  'GITHUB_ID',
  'GITHUB_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GEMINI_API_KEY',
];

const optional = {
  MOCK_AI: 'false',
  S3_ENDPOINT: '',
  S3_REGION: 'auto',
  S3_BUCKET: 'skillforge-recordings',
  S3_ACCESS_KEY_ID: '',
  S3_SECRET_ACCESS_KEY: '',
};

export function validateEnv() {
  const missing = [];
  const isProd = process.env.NODE_ENV === 'production';

  for (const key of required) {
    if (!process.env[key]) missing.push(key);
  }

  if (isProd) {
    for (const key of requiredInProduction) {
      if (!process.env[key]) missing.push(key);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables:\n  ${missing.join('\n  ')}\n\n` +
      'Copy .env.example to .env.local and fill in the values.'
    );
  }

  // Warn about AI key in non-mock mode
  if (process.env.MOCK_AI !== 'true' && !process.env.GEMINI_API_KEY) {
    console.warn('[env] GEMINI_API_KEY not set. Set MOCK_AI=true for testing without API credits.');
  }

  // Warn about S3 fallback
  if (!process.env.S3_ENDPOINT) {
    console.warn('[env] S3_ENDPOINT not set — using local filesystem storage.');
  }
}

// Run validation on import
validateEnv();
