// src/utils/logger.js — Logger sanitizado para asisDNI
// Niveles: debug, info, warn, error
// En producción: debug/info noop; warn/error se imprimen en consola
// Sanitiza UUIDs, emails y montos sensibles antes de loggear

const IS_DEV = __DEV__;

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const AMOUNT_RE = /\b\d+(?:\.\d{1,2})?\b/g;

function sanitizeValue(val) {
  if (typeof val === "string") {
    return val
      .replace(UUID_RE, "[UUID]")
      .replace(EMAIL_RE, "[EMAIL]")
      .replace(AMOUNT_RE, (m) => {
        const n = parseFloat(m);
        if (n > 0 && n < 10000) return "[MONTO]";
        return m;
      });
  }
  if (val instanceof Error) {
    return (
      val.message?.replace(UUID_RE, "[UUID]")?.replace(EMAIL_RE, "[EMAIL]") ||
      "[Error]"
    );
  }
  if (Array.isArray(val)) return val.map(sanitizeValue);
  if (val && typeof val === "object") {
    try {
      const clean = {};
      for (const [k, v] of Object.entries(val)) {
        clean[k] = sanitizeValue(v);
      }
      return clean;
    } catch {
      return "[Object]";
    }
  }
  return val;
}

function formatArgs(args) {
  return args.map(sanitizeValue);
}

const logger = {
  debug(...args) {
    if (!IS_DEV) return;
    console.debug("[DEBUG]", ...formatArgs(args));
  },

  info(...args) {
    if (!IS_DEV) return;
    console.info("[INFO]", ...formatArgs(args));
  },

  warn(...args) {
    const clean = formatArgs(args);
    if (IS_DEV) console.warn("[WARN]", ...clean);
  },

  error(...args) {
    const clean = formatArgs(args);
    if (IS_DEV) console.error("[ERROR]", ...clean);
  },
};

export default logger;
