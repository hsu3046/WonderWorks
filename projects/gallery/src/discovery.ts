// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import type { Work as Project, Variant } from './catalog.ts';
import { sourceURL } from './catalog.ts';
import { exercise, guidePath, guideTitle, intro, skillPath, workshopIndex, workshopPage } from './workshop.ts';
import {flatten} from './tags.ts';
import { escapeHTML as escape } from './render.ts';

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
  return {
    name: variant.name,
    description: project.description,
    specs: project.specs,
    lang: 'en',
  };
}

// Keep the button, keyboard shortcut and accessible description in sync.
const withoutSettings = new Set([
  'watershed','kyoto','canopy','koenji','last-train','abduction','gyeongbokgung','christmas',
  'quarantine','shabon','afterglow','whiteout','skyglider','cocoon','membrane',
]);
export const hasSettings = (id: string) => !withoutSettings.has(id);

// Gallery cards carry the full description and specs. Only gestures belong here.
const instructions: Record<string,string> = {
  ocean: 'Move to scatter the school. Tap for ripples.',
  pendulum: 'Drag to look. Walk with WASD or the arrow keys. R restarts the tour.',
  aquarium: 'Tap a fish to follow it. Pinch or scroll to zoom.',
  tension: 'Pluck a strand to attract the spiders. Pull harder to break it.',
  'golden-temple': 'Drag to orbit. Press 1–9 or 0 to switch views.',
  harbor: '', // Drift shows its instructions above the camera cards.
  lightning: 'Tap for lightning. This scene contains flashing lights.',
  pond: 'Tap for ripples. Drag to look around.',
  foliage: 'Drag to orbit. Scroll to zoom.',
  crawler: 'Tap a word to feed a spider.',
  citrus: 'Drag to stretch. Double-click to switch fruit.',
  melon: 'Drag to stretch or slice. Double-click to switch fruit.',
  bloom: '',
  foil: '',
  prism: 'Click the card to advance. Drag to tilt.',
  chroma: '',
  origami: 'Drag to rotate. Pinch or scroll to zoom.',
  dearly: '',
  'lock-in-youth': 'Drag to look. Tap the floor or use WASD to walk. Scroll or pinch to zoom.',
  cassette: '',
  'cd-collection': 'Select an album to inspect its case. Drag to rotate it.',
  'commerce-globe': 'Steer with WASD, arrow keys or a drag. Press Space or tap on mobile to jump.',
};

export function renderGuide(project: Project, variant: Variant) {
  const { name, lang } = details(project, variant);
  const instruction = hasSettings(variant.id) ? instructions[variant.id] : undefined;
  const variants = project.variants.length > 1 ? '<nav class="ww-variants" aria-label="Fruit">' +
    project.variants.map(v=>v.path===variant.path ? `<span aria-current="page">${escape(v.name)}</span>` :
      `<a href="${escape(v.path)}">${escape(v.name)}</a>`).join('') + '</nav>' : '';
  return `<div id="ww-signature">
    <a id="ww-brand" href="/#project-${escape(project.id)}">WONDERWORKS</a>
    <div id="ww-title" role="heading" aria-level="1">${escape(name)}</div>
    <a id="ww-back" href="/#project-${escape(project.id)}">← Back to Collection</a>
  </div>
  <dialog id="ww-guide" closedby="any" aria-label="${lang === 'ko' ? '설정' : 'Settings'}" ${instruction ? 'aria-describedby="ww-description"' : ''}>
    <div id="ww-actions"><button type="button" data-ww-close aria-label="${lang === 'ko' ? '설정 닫기' : 'Close settings'}"></button></div>
    ${variants}
    ${instruction ? `<p id="ww-description">${escape(instruction)}</p>` : ''}
    <div id="ww-content"></div>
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
  const title = 'Make interactive art with AI | Wonderworks';
  const description = `Make interactive art with AI. Explore ${projects.length} motion graphics projects with video demos, GitHub source code and prompts for Three.js, WebGPU and more.`;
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
      subjectOf: { '@id': canonical(guidePath(project)) + '#lesson' },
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
      name: title, description, lang: 'en', url: home, image: canonical('/media/og-wonderworks-v3.jpg'),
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
        <p>${instructions}</p><p><a style="color:inherit" href="${guidePath(project)}">AI prompts and tutorial</a></p><a href="/#project-${escape(project.id)}" style="color:inherit">Wonderworks</a>
      </section></noscript>`;
    const lessonLink = `<link rel="help" href="${guidePath(project)}">`;
    return inject(html, metadata).replace('</head>',lessonLink+'</head>').replace('</body>', () => guide + fallback + '</body>');
  }

  const workshop = new Map<string, string>();
  const learn = canonical('/make/');
  const indexList = projects.map((p,i)=>({
    '@type':'ListItem', position:i+1, name:exercise(p).question, url:canonical(guidePath(p)),
  }));
  workshop.set('/make/index.html', inject(workshopIndex(projects), {
    name: guideTitle + ' | Wonderworks', description:intro, url:learn, lang:'en',
    image:canonical('/media/og-wonderworks-v3.jpg'),
    graph:[publisher, website, {
      '@type':'CollectionPage', '@id':learn+'#guides', name:guideTitle, url:learn,
      description:intro, isPartOf:{'@id':website['@id']}, inLanguage:'en',
      mainEntity:{'@type':'ItemList',numberOfItems:indexList.length,itemListElement:indexList},
    }],
  }));
  for(const p of projects){
    const { question, answer, text, sources, movie } = exercise(p);
    const url=canonical(guidePath(p)), image=canonical(p.image);
    const themes = new Set(p.tags.theme);
    const score = (w:Project)=>w.tags.theme.filter(tag=>themes.has(tag)).length*2+
      w.tags.experience.filter(tag=>p.tags.experience.includes(tag)).length;
    const related=projects.filter(w=>w!==p).sort((a,b)=>score(b)-score(a)).slice(0,2);
    const lesson = {
      '@type':'LearningResource','@id':url+'#lesson',url,name:question,description:answer,
      image,inLanguage:'en',learningResourceType:'Tutorial',educationalLevel:'Beginner',
      publisher:{'@id':publisher['@id']},isPartOf:{'@id':learn+'#guides'},
      about:p.variants.map(v=>({'@id':canonical(v.path)+'#work',name:v.name,url:canonical(v.path)})),
      teaches:answer,keywords:p.tech,associatedMedia:{'@type':'MediaObject',contentUrl:canonical(movie),encodingFormat:'video/mp4'},
      citation:[sourceURL(p),...sources.map(s=>s.url),...(p.attribution?[p.attribution.url]:[])],
    };
    workshop.set(guidePath(p),inject(workshopPage(p,related),{
      name:question+' | Wonderworks',description:answer,url,image,lang:'en',
      graph:[publisher,website,lesson,{
        '@type':'WebPage','@id':url+'#page',url,name:question,inLanguage:'en',
        isPartOf:{'@id':website['@id']},mainEntity:{'@id':lesson['@id']},
      }],
    }));
    workshop.set('/make/'+p.id+'.md',text);
  }
  workshop.set('/make/prompts.md',projects.map(p=>exercise(p).text).join('\n---\n\n'));

  const urls = [home, ...pages.map(({ metadata }) => metadata.url), learn, ...indexList.map(entry=>entry.url)];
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
    'Wonderworks is published by AIB Inc. Each guide pairs the video demo with the source files, rendering techniques and a prompt for a coding assistant. The full gallery works have separate source code and asset credits.',
    'Use a browser with JavaScript. See the gallery credits for creators, code licenses and separate asset terms.',
    '', '## Collection', '',
    `- [Wonderworks](${home}) – Catalog, previews and source links on GitHub`,
    '- [Source repository](https://github.com/hsu3046/WonderWorks) – Build instructions and implementation notes',
    `- [Creator credits and licenses](${home}#credits) – Inspiration and source attribution`,
    '', '## Make your own', '',
    `- [Beginner guides](${learn}) – Build the effect with one prompt and two optional follow-ups`,
    `- [Shared motion skill](${canonical(skillPath)}) – Teaching workflow for coding assistants`,
    `- [All prompts](${canonical('/make/prompts.md')})`,
    ...projects.map(p=>`- [${p.title}](${canonical(guidePath(p))}) – ${exercise(p).question} ${p.tech.join(", ")}`),
    '', '## Experiences', '',
    ...pages.map(({ work }) =>
      `- [${work.name}](${work.url}) – ${work.description} (${work.keywords.join(', ')})`),
    '',
  ].join('\n');
  return { gallery, experiment, pages, workshop, sitemap, robots, llms };
}
