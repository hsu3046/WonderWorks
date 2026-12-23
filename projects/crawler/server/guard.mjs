// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each function instance keeps its own counts, so this stops one busy visitor
// or script, not a distributed crowd. A Vercel Firewall rule covers the rest.
const WINDOW = 60_000;
const LIMIT = 20;
const MAX_VISITORS = 5000;

export function createLimiter({ limit = LIMIT, window = WINDOW, now = Date.now } = {}) {
  const visitors = new Map();
  return function take(key) {
    const time = now();
    let visitor = visitors.get(key);
    if (!visitor || visitor.until <= time) {
      if (visitors.size >= MAX_VISITORS) {
        for (const [id, entry] of visitors) if (entry.until <= time) visitors.delete(id);
        // Every entry is live only during a flood. Forget the oldest one.
        if (visitors.size >= MAX_VISITORS) visitors.delete(visitors.keys().next().value);
      }
      visitors.delete(key);
      visitor = { count: 0, until: time + window };
      visitors.set(key, visitor);
    }
    if (visitor.count >= limit) return Math.max(1, Math.ceil((visitor.until - time) / 1000));
    visitor.count++;
    return 0;
  };
}

// Vercel overwrites this header, so a caller cannot choose the address.
// Local development has no such header and stays unlimited.
export const visitorAddress = headers => headers.get('x-forwarded-for')?.split(',')[0].trim() || undefined;

// Browsers send Sec-Fetch-Site; Safari before 16.4 sends only a Referer.
export function fromThisSite(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const host = request.headers.get('host') ?? new URL(request.url).host;
  try { return new URL(request.headers.get('referer') ?? '').host === host; }
  catch { return false; }
}
