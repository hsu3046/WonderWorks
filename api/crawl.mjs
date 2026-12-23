// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Vercel Web Handler; the same bounded fetcher is used by Vite locally.
import { handleCrawl } from '../projects/crawler/server/crawl.mjs';

export const GET = request => handleCrawl(request, {
  onFailure: failure => console.warn('[crawler]', JSON.stringify(failure)),
});
