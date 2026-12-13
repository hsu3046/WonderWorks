// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import type { Work as Project, Variant } from './catalog.ts';
import {flatten} from './tags.ts';
import { escapeHTML as escape } from './render.ts';

// These pages have Korean controls. Keep the two Fruit Jelly interactions distinct
// even though they share a collection card and source folder.
const localized: Record<string, { name: string; description: string; specs: Project['specs'] }> = {
  aquarium: {
    name: 'Aquarium',
    description: '물고기 한 마리를 따라 수초 사이를 헤엄치거나 나만의 수조를 꾸며 보세요. 돌과 유목을 배치하고 물살과 조명을 바꿀 수 있습니다.',
    specs: [['수조', '시작 시 82마리 · 최대 160마리'], ['꾸미기', '물고기 모델 180개 · 장식 27개 · 조명 4종'], ['관찰', '물고기를 눌러 추적 · 드래그로 이동 · 휠이나 핀치로 확대']],
  },
  crawler: {
    name: 'Web Crawler · 문장을 먹는 거미',
    description: '샘플 문서나 공개 웹페이지를 열고 단어를 눌러 거미에게 건네보세요. 거미가 글줄을 타고 움직이며 단어나 문장을 먹습니다.',
    specs: [['시작', '공개 웹 주소 입력 또는 샘플 페이지 열기'], ['조작', '거미 수와 속도 조절 · 일시 정지 · 본문 복원']],
  },
};

function details(project: Project, variant: Variant) {
  if (variant.id === 'citrus') return {
    name: 'Fruit Jelly · Citrus',
    lang: 'en',
    description: 'Pull the citrus slice and release it. Adjust the firmness and damping to change how it springs back.',
    specs: [['Controls', 'Drag to stretch or press Space to bounce.'], ['Inspect', 'Show the mesh and track volume and lift.']],
  };
  if (variant.id === 'melon') return {
    name: 'Fruit Jelly · Watermelon',
    lang: 'en',
    description: 'Stretch a slice of watermelon jelly and let it spring back. Cut it into pieces and adjust how quickly each one settles.',
    specs: [['Grab', 'Drag a piece and release it.'], ['Slice', 'Draw a line from one side to the other.'], ['Damping', 'Increase to settle faster.']],
  };
  const local = localized[variant.id];
  return local ? { ...local, lang: 'ko' } : {
    name: variant.name,
    description: project.description,
    specs: project.specs,
    lang: 'en',
  };
}

// A single copy of the guide is available to players and to readers of the HTML.
// Keep alternative variants reachable through real links, even without the picker.
export function renderGuide(project: Project, variant: Variant) {
  const { name, description, specs, lang } = details(project, variant);
  const rows = specs.map(([term, value]) =>
    `<div><dt>${escape(term)}</dt><dd>${escape(value)}</dd></div>`).join('');
  const other = project.variants.filter(v => v.path !== variant.path).map(v =>
    `<a href="${escape(v.path)}">${escape(lang === 'en' ? v.name : details(project, v).name)}</a>`).join('');
  return `<div id="ww-signature">
    <a id="ww-brand" href="/#project-${escape(project.id)}">WONDERWORKS</a>
    <div id="ww-title" role="heading" aria-level="1">${escape(name)}</div>
    <a id="ww-back" href="/#project-${escape(project.id)}">← Back to Collection</a>
  </div>
  <dialog id="ww-guide" closedby="any" aria-label="${lang === 'ko' ? '설정' : 'Settings'}" aria-describedby="ww-description">
    <div id="ww-actions"><button type="button" data-ww-close aria-label="${lang === 'ko' ? '설정 닫기' : 'Close settings'}"></button></div>
    <p id="ww-description">${escape(description)}</p>
    <dl>${rows}</dl>
    ${other}
  </dialog>`;
}

const publisher = {
  '@type': 'Organization', '@id': 'https://www.aib.vote/#organization',
  name: 'AIB Inc.', url: 'https://www.aib.vote/',
};

export function siteOrigin(value: string) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('PUBLIC_SITE_URL must be a bare HTTP or HTTPS origin.');
  }
  return url.origin;
}

type Metadata = {
  name: string; description: string; url: string; image: string; lang: string;
  graph: object[];
};

function inject(html: string, { name, description, url, image, lang, graph }: Metadata) {
  // The supplied Bubble Day document places a title and second viewport in the
  // body. Regularize the published copy without changing the upstream archive.
  let viewportSeen = false;
  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, '')
    .replace(/<meta\s+name=["']?viewport\b[^>]*>/gi, tag => {
      if (viewportSeen) return '';
      viewportSeen = true;
      return tag;
    });
  const fullTitle = escape(name);
  const summary = escape(description);
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
  return cleaned.replace('</head>', () => `
    <title>${fullTitle}</title>
    <meta name="description" content="${summary}">
    <meta name="robots" content="max-image-preview:large">
    <link rel="canonical" href="${escape(url)}">
    ${/rel=["']icon["']/i.test(cleaned) ? '' : '<link rel="icon" href="/mark.svg">'}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Wonderworks">
    <meta property="og:locale" content="${lang === 'ko' ? 'ko_KR' : 'en_US'}">
    <meta property="og:title" content="${fullTitle}">
    <meta property="og:description" content="${summary}">
    <meta property="og:url" content="${escape(url)}">
    <meta property="og:image" content="${escape(image)}">
    <meta property="og:image:alt" content="${fullTitle}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${fullTitle}">
    <meta name="twitter:description" content="${summary}">
    <meta name="twitter:image" content="${escape(image)}">
    <meta name="twitter:image:alt" content="${fullTitle}">
    <script type="application/ld+json">${data}</script>
  </head>`);
}

export function discovery(projects: Project[], origin: string) {
  const canonical = (path: string) => new URL(path, origin).href;
  const home = canonical('/');
  const title = 'Wonderworks — Interactive Three.js Art and Browser Games';
  const description = `Explore ${projects.length} interactive works from AIB Inc. Play browser games, watch video previews and explore source code on GitHub for Three.js scenes with Blender assets.`;
  const website = {
    '@type': 'WebSite', '@id': canonical('/#website'), name: 'Wonderworks',
    url: home, publisher: { '@id': publisher['@id'] },
  };
  const collection = {
    '@type': 'CollectionPage', '@id': canonical('/#collection'), url: home, name: title,
    description, inLanguage: 'en', isPartOf: { '@id': website['@id'] },
  };
  const pages = projects.flatMap(project => project.variants.map(variant => {
    const { name, description, lang } = details(project, variant);
    const url = canonical(variant.path);
    const image = canonical(variant.image);
    const work = {
      '@type': 'CreativeWork', '@id': url + '#work', url, name, image,
      description, inLanguage: lang, genre: project.tags.experience,
      keywords: [...new Set([...flatten(project.tags), ...project.tech])], publisher: { '@id': publisher['@id'] },
      isPartOf: { '@id': collection['@id'] },
    };
    const page = {
      '@type': 'WebPage', '@id': url + '#page', url, name, description, inLanguage: lang,
      isPartOf: { '@id': website['@id'] }, mainEntity: { '@id': work['@id'] },
    };
    const metadata = {
      name: lang === 'ko' ? `${name} | Wonderworks` : `${name} — ${work.genre.join(' · ')} | Wonderworks`,
      description, lang, url, image, graph: [publisher, website, collection, page, work],
    };
    return { project, variant, metadata, work };
  }));

  function gallery(html: string) {
    const mainEntity = {
      '@type': 'ItemList', numberOfItems: projects.length,
      itemListElement: projects.map((project, i) => ({
        '@type': 'ListItem', position: i + 1, name: project.title,
        url: canonical(project.variants[0]!.path), image: canonical(project.image),
      })),
    };
    return inject(html, {
      name: title, description, lang: 'en', url: home, image: canonical('/media/og-wonderworks-v2.jpg'),
      graph: [publisher, website, { ...collection, mainEntity }],
    });
  }

  function experiment(html: string, { project, variant, metadata }: typeof pages[number]) {
    const guide = html.includes('id="ww-guide"') ? '' : renderGuide(project, variant);
    const instructions = metadata.lang === 'ko' ? 'JavaScript를 켜면 작품을 체험할 수 있습니다.' : 'Enable JavaScript to interact with this work.';
    // Full-screen canvases and loaders otherwise obscure the entire fallback.
    const fallback = `<noscript><style>body > :not(noscript){display:none!important}body{overflow:auto!important}</style>
      <section style="padding:2rem;background:#111215;color:white;font:16px/1.5 system-ui">
        <h1>${escape(metadata.name)}</h1><p>${escape(metadata.description)}</p>
        <p>${instructions}</p><a href="/#project-${escape(project.id)}" style="color:inherit">Wonderworks</a>
      </section></noscript>`;
    return inject(html, metadata).replace('</body>', () => guide + fallback + '</body>');
  }

  const urls = [home, ...pages.map(({ metadata }) => metadata.url)];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}
</urlset>
`;
  const robots = `User-agent: *\nAllow: /\nSitemap: ${canonical('/sitemap.xml')}\n`;
  // A direct reading index for tools that opt in. The sitemap and complete
  // server-rendered catalog remain the primary discovery paths.
  const llms = [
    '# Wonderworks', '', '> ' + description, '',
    'AIB Inc. uses Three.js, Blender, OpenAI GPT Astra and Anthropic Claude Fable in its creative workflow. Individual works use different tools.',
    'Use a browser with JavaScript. Each project includes its own credits, controls and source notice. Asset licenses vary by work.',
    '', '## Collection', '',
    `- [Wonderworks](${home}) – Catalog, previews and source links on GitHub`,
    '- [Source repository](https://github.com/hsu3046/WonderWorks) – Build instructions and implementation notes',
    `- [Creator credits and licenses](${home}#credits) – Inspiration and source attribution`,
    '', '## Experiences', '',
    ...pages.map(({ work }) =>
      `- [${work.name}](${work.url}) – ${work.description} (${work.keywords.join(', ')})`),
    '',
  ].join('\n');
  return { gallery, experiment, pages, sitemap, robots, llms };
}
