const { isIP } = require('node:net');
const { randomUUID } = require('node:crypto');

const production = !!process.env.VERCEL || process.env.NODE_ENV === 'production';
const policy = [
  "default-src 'self'", "object-src 'none'", "base-uri 'none'",
  "frame-ancestors 'none'", "form-action 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client https://cdn.jsdelivr.net/npm/chart.js@4.6.3/dist/chart.umd.min.js",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: blob: https://accounts.google.com https://*.googleusercontent.com",
  "connect-src 'self' https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/"
].join('; ');

function headers(req, res, next) {
  res.set({
    "Content-Security-Policy": policy,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cache-Control": "no-store"
  });
  if (production) res.set("Strict-Transport-Security", "max-age=31536000");
  const id = randomUUID();
  res.set("X-Request-Id", id);
  // Only fixed labels, status and a correlation ID. No headers, URLs or bodies.
  res.on("finish", () => {
    if (res.statusCode >= 500 || res.statusCode === 429)
      console.error(JSON.stringify({
        event: "request_failed", id, status: res.statusCode,
        ...res.locals.transactionFailure,
        ...res.locals.plannerFailure
      }));
  });
  next();
}

function sameOrigin(req, res, next) {
  if (['GET','HEAD'].includes(req.method)) return next();
  const origin = req.get("origin");
  const expected = (production ? "https://" : req.protocol + "://") + req.get("host");
  if ((origin && origin !== expected) ||
      (req.get("sec-fetch-site") && req.get("sec-fetch-site") !== "same-origin") ||
      req.get("X-Expense-Request") !== "1") {
    return res.status(403).json({success:false, message:"Open Expense Tracker and retry."});
  }
  next();
}

function clientIP(req) {
  const value = process.env.VERCEL ? req.get('x-vercel-forwarded-for')?.trim() : null;
  return value && isIP(value) ? value : req.socket.remoteAddress;
}
module.exports = { headers, sameOrigin, clientIP, production };
