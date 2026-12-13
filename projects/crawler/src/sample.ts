// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { PageContent } from './types';

// Original AIB sample prose. This is never presented as fetched Wikipedia text.
export const sample: PageContent = {
  title: 'The web is a living thing.', url: 'wonderworks://field-notes', source: 'demo', truncated: false,
  blocks: [
    { kind: 'h1', text: 'The web is a living thing.' },
    { kind: 'p', text: 'Every page is a little ecosystem. Words gather into sentences, sentences branch into stories, and links reach out like silken threads. Somewhere in this tangle, a small creature is getting hungry.' },
    { kind: 'h2', text: '01 / A different kind of crawler' },
    { kind: 'p', text: 'Most web crawlers move quietly. They follow an address, collect a page, and disappear into the machinery of a search engine. This one has eight legs, a curious nature, and an appetite for language.' },
    { kind: 'p', text: 'Watch closely. A foot finds its place between two words. Another reaches across a line. The body turns toward a fragment of meaning, and a sentence begins to come undone. Nothing is wasted. Every little letter becomes part of the journey.' },
    { kind: 'quote', text: 'What if reading a page left a beautiful, visible trace?' },
    { kind: 'h2', text: '02 / Follow the thread' },
    { kind: 'p', text: 'A spider understands a web through movement. A vibration becomes a direction; a direction becomes a path. Our little crawler follows a similar instinct, looking for nearby words and leaving a fine thread behind.' },
    { kind: 'p', text: 'Click a word to offer it to the spider. Give it a whole sentence when it is especially hungry. Slow things down to watch the choreography, or invite a few friends to share the feast.' },
    { kind: 'h2', text: '03 / 03 / An ecosystem of sentences' },
    { kind: 'p', text: 'To a spider, a page is a landscape. Eight feet step between letters. A word lifts from the paragraph, leaving a quiet patch of white and a thread of silk.' },
    { kind: 'p', text: 'Tap any word to offer the spider a meal. Scroll down for more stories, or enter a web address to give it a new landscape.' },
    { kind: 'h2', text: '04 / An endless appetite' },
    { kind: 'p', text: 'The internet keeps growing, one thought at a time. A field note from a distant island. An explanation of the stars. A recipe written on a rainy afternoon. No two pages taste quite the same.' },
    { kind: 'p', text: 'At the end of a page, follow a discovered link to continue exploring. Or restore the words and let the dance begin again. The original page stays exactly as its author left it.' },
  ],
  links: [
    { title: 'The first website', url: 'https://info.cern.ch/hypertext/WWW/TheProject.html' },
    { title: 'Example Domain', url: 'https://example.com' },
  ],
};
