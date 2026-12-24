// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Collection page copy. index.html, render.ts and explorer.ts name these keys.
// Keys under "page" may hold markup. Everything else is escaped where it is used.
export const page = {
  nav: 'Main navigation',
  collection: 'Collection',
  guides: 'Guides',
  about: 'About',
  credits: 'Credits',
  language: 'Language',
  note: 'INDEPENDENT WEB EXPERIMENTS',
  heroEyebrow: 'A COLLECTION OF DIGITAL CURIOSITIES',
  heroTitle: 'Things that<br>feel <em>alive.</em>',
  heroText: 'Play with interactive art, then make your own.',
  heroLink: 'Explore AI prompts and guides',
  sculpture: 'Glass and chrome sculpture. Drag or use the arrow keys to rotate. Press Home to reset.',
  fallback: 'A luminous underwater shoal',
  filter: 'Filter works',
  groups: 'Tag groups',
  options: 'Available tags',
  clear: 'Clear all',
  empty: 'No works match this selection.',
  showAll: 'Show all works',
  aboutEyebrow: 'ABOUT WONDERWORKS',
  aboutTitle: 'A place to follow<br>the <em>“what if?”</em>',
  about1: '“I made this in one shot.”',
  about2: 'I see that line a lot on X, Instagram and YouTube, usually under an animation I can’t stop watching. Then I try it myself. Getting a whole scene right with a single prompt is harder than it looks.',
  about3: 'I believe anyone can use AI to create a masterpiece of their own. I built Wonderworks to give you a better chance of getting an effect right in one shot. For each piece, I’ve distilled what worked into a starter prompt you can give to an AI assistant.',
  about4: 'You can try it even if you’ve never written a line of code. Then explore the source, meet the artists who inspired the work and see where your own “what if?” takes you.',
  about5: 'Special thanks to GPT and Claude, the two AI artists I worked with on every piece. How many shots did it take me? I lost count.',
  creditsLink: 'Credits and licenses',
  creditsEyebrow: 'CREDITS AND LICENSES',
  creditsTitle: 'Curiosity,<br><em>with credit.</em>',
  ownCode: 'AIB original code · GPL-3.0-only',
  notices: 'Licenses and asset notices',
  closing: 'MADE TO MAKE YOU LOOK TWICE.',
};

export const text = {
  title: 'Wonderworks — Interactive Art, Motion Graphics & AI Prompts',
  description: 'Explore {count} interactive works and learn how to make motion graphics with AI. Start with copyable prompts, a reusable skill and project code from AIB Inc.',
  launch: 'Launch',
  launchWork: 'Launch {title}',
  hold: 'Hold or press Space to pause or resume the preview',
  download: 'Download',
  downloadWork: 'Download {title} source via GitHub',
  source: 'Open source folder on GitHub',
  prompts: 'Prompts',
  promptsWork: 'AI prompts for {title}',
  variations: '{title} variations',
  webgpu: 'WebGPU required',
  moreCredits: 'Show more credits ({count})',
  fewerCredits: 'Show less',
  creditList: 'Project inspirations and original code credits',
  creditListMore: 'Additional project credits',
  noCredit: 'See the source notice for credits',
};

/** The few words the page still needs once it is running. */
export const live = {
  more: 'More',
  less: 'Less',
  moreAbout: 'More details for {title}',
  lessAbout: 'Less details for {title}',
  remove: 'Remove {tag}',
};

/** The frame around every work. */
export const frame = {
  back: '← Back to Collection',
  previous: 'Previous',
  next: 'Next',
  previousWork: 'Previous: {title}',
  nextWork: 'Next: {title}',
  works: 'Works',
  settings: 'Settings',
  closeSettings: 'Close settings',
};
