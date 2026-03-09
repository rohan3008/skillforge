/**
 * Structured logger with levels, timestamps, and context.
 * Lightweight alternative to pino — no extra dependency needed.
 * Outputs JSON in production, human-readable in development.
 */

const isDev = process.env.NODE_ENV !== 'production';

function formatLog(level, message, context = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...context,
  };

  if (context.error instanceof Error) {
    entry.error = context.error.message;
    entry.stack = context.error.stack;
  }

  if (isDev) {
    const prefix = { info: 'ℹ', warn: '⚠', error: '✖', debug: '⚙' }[level] || '•';
    const ctx = Object.keys(context).length > 0
      ? ' ' + JSON.stringify(context)
      : '';
    return `${prefix} [${level.toUpperCase()}] ${message}${ctx}`;
  }

  return JSON.stringify(entry);
}

export const log = {
  info(message, context) {
    console.log(formatLog('info', message, context));
  },
  warn(message, context) {
    console.warn(formatLog('warn', message, context));
  },
  error(message, context) {
    console.error(formatLog('error', message, context));
  },
  debug(message, context) {
    if (isDev) console.debug(formatLog('debug', message, context));
  },
};
