// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import type { Work as Project, Variant } from './catalog.ts';
import { projects as published, sourceURL } from './catalog.ts';
import { exercise, guidePath, skillsRepo, workshopIndex, workshopPage } from './workshop.ts';
import {flatten} from './tags.ts';
import {touchHints} from './locales/touch.ts';
import { escapeHTML as escape } from './render.ts';
import { guidesPath, homePath, languages, locales, openGraph, put, translate, type Language } from './locale.ts';
import dates from './dates.json' with { type: 'json' };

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
    lang: ['studio-8277','marble-post','skyline','world-tree','gacha-yokocho', 'plush-parlor', 'pisa', 'reefbreak', 'parallax', 'kuroshio'].includes(project.id) ? 'ko' : 'en',
  };
}

// Gallery cards carry the full description and specs. Only gestures belong here.
const instructions: Record<string,string> = {
  'gyeongbokgung': 'Drag to look around, fly with WASD and Q/E, or press R to rejoin the tour.',
  'watershed': 'Drag to look around. Press Space to pause and R to face forward.',
  'kyoto': 'Drag or use the arrow keys to look around. Pause with Space to explore with WASD.',
  'canopy': 'Drag to look around. Press R to face forward or Space to pause.',
  'koenji': 'Drag to look around. Move the playhead to revisit a moment.',
  'last-train': 'Drag to look around. Press R to face forward. Drag the playhead to seek.',
  'abduction': 'Drag to look around the station. Press R to face forward or drag the playhead to seek.',
  'christmas': 'Press Play to open the book. Use the caption controls to choose a language or hide subtitles.',
  'afterglow': 'Hold Space to accelerate. Steer with ← and →, brake with ↓ and press G for the map.',
  'quarantine': 'Move with WASD. Use the mouse to aim, left-click to fire and press R to reload. Esc releases the pointer.',
  'shabon': 'Touch the screen to blow bubbles. Drag to look around.',
  'whiteout': 'Steer with the arrow keys or by dragging. Hold a turn to drift, then release to accelerate.',
  'cocoon': 'Tap to release the cocoon. Drag to look around and scroll to zoom.',
  'membrane': 'Drag the membrane to stretch it. Pull farther to tear it.',
  'studio-8277': 'Choose a view in the toolbar. Walk with WASD, then drag or use the arrow keys to look around.',
  'quarks-to-cosmos': 'Scroll or pinch to change scale. Drag to rotate or press Space to start the tour.',
  'soft-serve': 'Hold to pour. Slide down to add more, then move sideways to shape the swirl.',
  'motion-reel': 'Choose a film to watch it, or play all 20 in sequence.',
  'marble-post': 'Drag to orbit. Space pauses the machine. Press F to follow the marble again.',
  chromatography: 'Drag to draw. Hold still to pool the ink. Press 1–4 to switch tools.',
  skyline: 'Select a landmark. Drag to orbit, scroll to zoom or press G for street level.',
  'gacha-yokocho': "Explore with WASD or tap the floor. Press E at a machine and turn the dial clockwise.",
  'plush-parlor': "Hold →, then ↑. Release to drop the claw. Press C to check the side view.",
  'pisa': "Press Space to drop the objects. Press F to follow the feather or 4 to walk across the square.",
  'heel-walk': 'Drag to look around her. Press Space to pause, comma or period to step one frame, B to see the bones and T to bring up the timeline.',
  'kuroshio': 'Walk with WASD. Drag to look around. Press 1–4 to change viewpoints and Space to pause.',
  'chameleon': 'Brush the flank or click open air to release a moth. Right-drag or use WASD to pan. Use arrow keys to orbit.',
  'handcraft': "Drag to orbit. Press Space to pause and use the timeline to inspect contact.",
  'parallax': "Drag to look around, choose a target with N and press G to approach. Press X to stop.",
  'reefbreak': "Hold ↓ through the barrel. Release and jump with Space on the open face, then follow the trick prompt.",
  'world-tree': 'Walk with WASD. Drag to look around. Press B to find the animals or V to see your footprints.',
  ocean: 'Move to scatter the school. Tap for ripples.',
  pendulum: 'Drag or use the arrow keys to look. Walk with WASD. R restarts the tour.',
  aquarium: 'Tap a fish to follow it. Pinch or scroll to zoom.',
  tension: 'Pluck silk to call the spiders. Pull harder to break it. WASD moves, arrows turn, right drag pans and Home resets the view.',
  'golden-temple': 'Drag to orbit. Press 1–9 or 0 to switch views.',
  harbor: '', // Drift shows its instructions above the camera cards.
  skyglider: '', // The squirrel puts its own list of keys here.
  lightning: 'Tap for lightning. This scene contains flashing lights.',
  pond: 'Tap for ripples. Drag to look around.',
  'moonlit-river': 'Drag the water or a rock. Drag the banks to look around.',
  'fog-mountain': 'Drag the fog to part it. Drag the hills to look around.',
  foliage: 'Drag to orbit. Scroll to zoom.',
  crawler: 'Tap a word to feed a spider.',
  citrus: 'Drag to stretch. Double-click to switch fruit.',
  melon: 'Drag to stretch or slice. Double-click to switch fruit.',
  bloom: 'Enter a link, choose a bouquet and turn the flowers into a QR code. Check the code before saving.',
  foil: 'Drag to tilt the card. Choose where to add foil, then open the card to see your photo and message.',
  prism: 'Click the card to advance. Drag to tilt.',
  chroma: 'Choose a motion, then adjust its speed and colours. Copy the link to share this variation.',
  origami: 'Drag to rotate. Pinch or scroll to zoom.',
  dearly: 'Write a letter, choose a stamp and seal the envelope. Letters stay in this browser.',
  cassette: 'Drag to turn the cassette. Play or rewind to watch the reels turn.',
  'bukchon-alley': 'Drag or use the arrow keys to look. Walk with WASD or a tap on the ground. Press Shift to speed up.',
  'cd-collection': 'Select an album to inspect its case. Drag to rotate it.',
  'commerce-globe': 'Steer with WASD, arrow keys or a drag. Press Space or tap on mobile to jump.',
};

// Works follow the gallery's own order, and the last one leads back to the first.
export function neighbours(project: Project, works: readonly Project[] = published) {
  const at = works.findIndex(work => work.id === project.id);
  if (at < 0) throw new Error(`${project.id} is not in the collection`);
  return {
    previous: works[(at + works.length - 1) % works.length]!,
    next: works[(at + 1) % works.length]!,
  };
}

// The page itself is English. This rewrites the frame for visitors who came
// from the Korean or Japanese collection, before the work has painted.
function translateFrame(project: Project, variant: Variant) {
  const at = project.variants.indexOf(variant);
  const { previous, next } = neighbours(project);
  const words = Object.fromEntries(languages.filter(language => language !== 'en').map(language => {
    const { frame, text, works } = locales[language];
    const work = translate(project, language), hint = works?.[project.id]?.hint;
    const several = work.variants.length > 1;
    const before = translate(previous, language), after = translate(next, language);
    return [language, {
      home: homePath(language) + '#project-' + project.id,
      text: {
        '#ww-title': several ? work.title + ' · ' + work.variants[at]!.name : work.title,
        '#ww-settings-title': frame.settings,
        '.ww-step[rel=prev]': frame.previous,
        '.ww-step[rel=next]': frame.next,
        ...(hint ? { '#ww-description': typeof hint === 'string' ? hint : hint[at] } : {}),
        ...Object.fromEntries(several ? work.variants.map((v, i) => [`.ww-variants>:nth-child(${i + 1})`, v.name]) : []),
      },
      // An accessible name, then a tooltip where there is one.
      label: {
        '#ww-back': [frame.back],
        '#ww-travel': [frame.works],
        '.ww-step[rel=prev]': [put(frame.previousWork, before), before.title],
        '.ww-step[rel=next]': [put(frame.nextWork, after), after.title],
        '#ww-guide': [frame.settings],
        ...(several ? { '.ww-variants': [put(text.variations, work)] } : {}),
        '#ww-open': [frame.settings, frame.settings + ' (?)'],
        '[data-ww-close]': [frame.closeSettings],
      },
    }];
  }));
  return `<script id="ww-words">(all=>{
// Another tab can change the saved preference. Follow the collection that
// opened this work and carry its language along the previous/next links.
let lang=new URL(location.href).searchParams.get('ww-lang');
if(lang!=='en'&&!Object.hasOwn(all,lang))lang=null;
if(!lang && document.referrer) {
  const from=new URL(document.referrer);
  if(from.origin===location.origin) {
    const first=from.pathname.split('/')[1];
    if(Object.hasOwn(all,first))lang=first;
    else if(!first||first==='index.html'||first==='guides'||first==='make')lang='en';
  }
}
if(!lang)try{lang=localStorage.getItem('ww-language')}catch{}
if(lang==='en'||Object.hasOwn(all,lang)) {
  for(const link of document.querySelectorAll('a.ww-step,.ww-variants a')){
    const url=new URL(link.href);
    url.searchParams.set('ww-lang',lang);
    link.href=url.href;
  }
}
const words=Object.hasOwn(all,lang)?all[lang]:null;
const gestures=${JSON.stringify(touchHints[variant.id] ?? null).replaceAll('<', '\\u003c')};
if(gestures && matchMedia('(pointer: coarse)').matches) {
  if(words)words.text['#ww-description']=gestures[lang];
  else document.getElementById('ww-description').textContent=gestures.en;
}
if(!words)return;
document.getElementById('ww-signature').lang=lang;
const each=(list,change)=>{for(const key in list)for(const node of document.querySelectorAll(key)){node.lang=lang;change(node,list[key])}};
each(words.text,(node,text)=>{node.textContent=text});
document.title=words.text['#ww-title']+' | Wonderworks';
each(words.label,(node,[label,title])=>{node.setAttribute('aria-label',label);if(title)node.title=title});
document.getElementById('ww-back').href=words.home;
})(${JSON.stringify(words).replaceAll('<', '\\u003c')})</script>`;
}

function step(rel: 'prev' | 'next', work: Project) {
  const text = rel === 'prev' ? 'Previous' : 'Next';
  const label = text + ' work · ' + work.title;
  return `<a class="ww-step" rel="${rel}" href="${escape(work.variants[0]!.path)}" data-ww-icon="caret-${rel==='prev'?'left':'right'}" title="${escape(work.title)}" aria-label="${escape(label)}">${text}</a>`;
}

/** Works whose settings end with their own fields, without a way on to the neighbours. */
export const unlinked: ReadonlySet<string> = new Set(['heel-walk']);

export function renderGuide(project: Project, variant: Variant) {
  const { name } = details(project, variant);
  const { previous, next } = neighbours(project);
  const instruction = instructions[variant.id];
  const variants = project.variants.length > 1 ? '<nav class="ww-variants" aria-label="Fruit">' +
    project.variants.map(v=>v.path===variant.path ? `<span aria-current="page">${escape(v.name)}</span>` :
      `<a href="${escape(v.path)}">${escape(v.name)}</a>`).join('') + '</nav>' : '';
  return `<div id="ww-signature" lang="en">
    <a id="ww-back" href="/#project-${escape(project.id)}" aria-label="${escape(locales.en.frame.back)}"><span id="ww-brand" aria-hidden="true"></span></a>
    <div id="ww-title" role="heading" aria-level="1">${escape(name)}</div>
  </div>
  <dialog id="ww-guide" lang="en" closedby="any" aria-label="Settings" ${instruction ? 'aria-describedby="ww-description"' : ''}>
    <div id="ww-actions"><strong id="ww-settings-title">Settings</strong><button type="button" data-ww-close aria-label="Close settings"></button></div>
    ${variants}
    ${instruction ? `<p id="ww-description">${escape(instruction)}</p>` : ''}
    <div id="ww-content"></div>
${unlinked.has(project.id) ? '' : `    <div id="ww-travel" role="navigation" aria-label="Works">
      ${step('prev', previous)}
      ${step('next', next)}
    </div>
`}  </dialog>${translateFrame(project, variant)}`;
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

type Film = { uploaded: string; seconds: number; width: number; height: number };
/** Facts recorded by scripts/update-dates.mjs. */
function film({ id, movie }: Variant): Film {
  const facts = (dates.films as Record<string, Film>)[movie];
  if (!facts) throw new Error(`No film facts for ${id}. Run npm run update:dates.`);
  return facts;
}

type Metadata = {
  video?: Film & { url: string };
  name: string; description: string; url: string; image: string; lang: string;
  graph: object[];
  /** The same page in every language, itself included. */
  alternates?: Alternate[];
};
type Alternate = { language: Language | 'x-default'; url: string };

function inject(html: string, { name, description, url, image, lang, graph, video, alternates = [] }: Metadata) {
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
    <link rel="canonical" href="${escape(url)}">${alternates.map(alternate => `
    <link rel="alternate" hreflang="${alternate.language}" href="${escape(alternate.url)}">`).join('')}
    ${/rel=["']icon["']/i.test(cleaned) ? '' : '<link rel="icon" href="/mark.svg">'}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Wonderworks">
    <meta property="og:locale" content="${openGraph[lang as Language]}">${alternates.filter(({ language }) => language !== lang && language !== 'x-default').map(({ language }) => `
    <meta property="og:locale:alternate" content="${openGraph[language as Language]}">`).join('')}
    <meta property="og:title" content="${fullTitle}">
    <meta property="og:description" content="${summary}">
    <meta property="og:url" content="${escape(url)}">
    <meta property="og:image" content="${escape(image)}">
    <meta property="og:image:alt" content="${fullTitle}">${video ? `
    <meta property="og:video" content="${escape(video.url)}">
    <meta property="og:video:type" content="video/mp4">
    <meta property="og:video:width" content="${video.width}">
    <meta property="og:video:height" content="${video.height}">` : ''}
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
  const about = (language: Language) => {
    const { title, description } = locales[language].text;
    return { title, description: put(description, { count: projects.length }) };
  };
  const { title, description } = about('en');
  const inEvery = (path: (language: Language) => string): Alternate[] => [
    ...languages.map(language => ({ language, url: canonical(path(language)) })),
    { language: 'x-default', url: canonical(path('en')) },
  ];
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
      video: { ...film(variant), url: canonical(variant.movie) },
    };
    return { project, variant, metadata, work };
  }));

  function gallery(html: string, language: Language) {
    const { title: name, description } = about(language), url = canonical(homePath(language));
    const mainEntity = {
      '@type': 'ItemList', numberOfItems: projects.length,
      itemListElement: projects.map(project => translate(project, language)).map((project, i) => ({
        '@type': 'ListItem', position: i + 1, name: project.title,
        url: canonical(project.variants[0]!.path), image: canonical(project.image),
      })),
    };
    return inject(html, {
      name, description, lang: language, url, image: canonical('/media/og-wonderworks-v3.jpg'), alternates: inEvery(homePath),
      graph: [publisher, website, { ...collection, '@id': url + '#collection', url, name, description, inLanguage: language, mainEntity }],
    });
  }

  function experiment(html: string, { project, variant, metadata }: typeof pages[number]) {
    const guide = html.includes('id="ww-guide"') ? '' : renderGuide(project, variant);
    const instructions = metadata.lang === 'ko' ? 'JavaScript를 켜면 작품을 체험할 수 있습니다.' : 'Enable JavaScript to interact with this work.';
    // Full-screen canvases and loaders otherwise obscure the entire fallback.
    // Preserve an authored recording above the general description and links.
    const fallback = `<noscript><style>body > :not(noscript,[data-ww-noscript]){display:none!important}body > [data-ww-noscript]{position:relative}body{overflow:auto!important}</style>
      <section style="padding:2rem;background:#111215;color:white;font:16px/1.5 system-ui">
        <h1>${escape(metadata.name)}</h1><p>${escape(metadata.description)}</p>
        <p>${instructions}</p><p><a style="color:inherit" href="${guidePath(project)}">AI prompts and tutorial</a></p><a href="/#project-${escape(project.id)}" style="color:inherit">Wonderworks</a>
      </section></noscript>`;
    const lessonLink = `<link rel="help" href="${guidePath(project)}">`;
    return inject(html, metadata).replace('</head>',lessonLink+'</head>').replace('</body>', () => guide + fallback + '</body>');
  }

  // The films play on the guide pages, so that is where search engines should find them.
  const films = (project: Project, language: Language) => {
    const work = translate(project, language);
    return project.variants.map((variant, i) => {
      const facts = film(variant), several = project.variants.length > 1;
      const { name, description } = language === 'en' ? details(project, variant) :
        { name: several ? work.title + ' · ' + work.variants[i]!.name : work.title, description: work.description };
      return {
        '@type': 'VideoObject', '@id': canonical(guidePath(project, language)) + '#film-' + variant.id, name, description,
        thumbnailUrl: [canonical(variant.image)], contentUrl: canonical(variant.movie), uploadDate: facts.uploaded,
        duration: `PT${facts.seconds}S`, width: facts.width, height: facts.height, encodingFormat: 'video/mp4',
        publisher: { '@id': publisher['@id'] },
      };
    });
  };

  const workshop = new Map<string, string>();
  function teach(language: Language) {
    const { title: name, intro } = locales[language].guide;
    const folder = guidesPath(language), learn = canonical(folder);
    const indexList = projects.map((p,i)=>({
      '@type':'ListItem', position:i+1, name:exercise(p,language).question, url:canonical(guidePath(p,language)),
    }));
    workshop.set(folder+'index.html', inject(workshopIndex(projects,language), {
      name: name + ' | Wonderworks', description:intro, url:learn, lang:language, alternates:inEvery(guidesPath),
      image:canonical('/media/og-wonderworks-v3.jpg'),
      graph:[publisher, website, {
        '@type':'CollectionPage', '@id':learn+'#guides', name, url:learn,
        description:intro, isPartOf:{'@id':website['@id']}, inLanguage:language,
        mainEntity:{'@type':'ItemList',numberOfItems:indexList.length,itemListElement:indexList},
      }],
    }));
    for(const p of projects){
      const { question, answer, text, sources } = exercise(p,language);
      const url=canonical(guidePath(p,language)), image=canonical(p.image), shown=films(p,language);
      const themes = new Set(p.tags.theme);
      const score = (w:Project)=>w.tags.theme.filter(tag=>themes.has(tag)).length*2+
        w.tags.experience.filter(tag=>p.tags.experience.includes(tag)).length;
      const related=projects.filter(w=>w!==p).sort((a,b)=>score(b)-score(a)).slice(0,2);
      const lesson = {
        '@type':'LearningResource','@id':url+'#lesson',url,name:question,description:answer,
        image,inLanguage:language,learningResourceType:'Tutorial',educationalLevel:'Beginner',
        publisher:{'@id':publisher['@id']},isPartOf:{'@id':learn+'#guides'},
        teaches:answer,keywords:p.tech,video:shown.map(video=>({'@id':video['@id']})),
        about:translate(p,language).variants.map(v=>({'@id':canonical(v.path)+'#work',name:v.name,url:canonical(v.path)})),
        citation:[sourceURL(p),...sources.map(source=>source.url),...(p.attribution?[p.attribution.url]:[])],
      };
      workshop.set(guidePath(p,language),inject(workshopPage(p,related,language),{
        name:question+' | Wonderworks',description:answer,url,image,lang:language,alternates:inEvery(to=>guidePath(p,to)),
        graph:[publisher,website,lesson,...shown,{
          '@type':'WebPage','@id':url+'#page',url,name:question,inLanguage:language,
          isPartOf:{'@id':website['@id']},mainEntity:{'@id':lesson['@id']},
        }],
      }));
      workshop.set(folder+p.id+'.md',text);
    }
    workshop.set(folder+'prompts.md',projects.map(p=>exercise(p,language).text).join('\n---\n\n'));
  }
  languages.forEach(teach);

  const works = dates.works as Record<string, string>;
  type FilmData = ReturnType<typeof films>[number];
  const entries: { url: string; changed: string | undefined; films?: FilmData[]; alternates?: Alternate[] }[] = [
    ...languages.map(language => ({ url: canonical(homePath(language)), changed: dates.gallery, alternates: inEvery(homePath) })),
    ...pages.map(({ project, metadata }) => ({ url: metadata.url, changed: works[project.id] })),
    ...languages.flatMap(language => [
      { url: canonical(guidesPath(language)), changed: dates.guides, alternates: inEvery(guidesPath) },
      ...projects.map(project => ({
        url: canonical(guidePath(project, language)), changed: dates.guides, films: films(project, language),
        alternates: inEvery(to => guidePath(project, to)),
      })),
    ]),
  ];
  const filmEntry = (video: FilmData) => `
    <video:video>
      <video:thumbnail_loc>${escape(video.thumbnailUrl[0]!)}</video:thumbnail_loc>
      <video:title>${escape(video.name)}</video:title>
      <video:description>${escape(video.description)}</video:description>
      <video:content_loc>${escape(video.contentUrl)}</video:content_loc>
      <video:duration>${parseInt(video.duration.slice(2))}</video:duration>
      <video:publication_date>${video.uploadDate}</video:publication_date>
    </video:video>`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(entry => {
  if (!entry.changed) throw new Error(`No date for ${entry.url}. Run npm run update:dates.`);
  const video = entry.films ? entry.films.map(filmEntry).join('') + '\n  ' : '';
  const links = (entry.alternates ?? []).map(({ language, url }) =>
    `\n    <xhtml:link rel="alternate" hreflang="${language}" href="${escape(url)}"/>`).join('') + (entry.alternates ? '\n  ' : '');
  return `  <url><loc>${escape(entry.url)}</loc><lastmod>${entry.changed}</lastmod>${links}${video}</url>`;
}).join('\n')}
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
    `- [Korean catalog](${canonical(homePath('ko'))}) and [Japanese catalog](${canonical(homePath('ja'))}) – The same works described in Korean and Japanese`,
    '- [Source repository](https://github.com/hsu3046/WonderWorks) – Build instructions and implementation notes',
    `- [Creator credits and licenses](${home}#credits) – Inspiration and source attribution`,
    '', '## Make your own', '',
    `- [Beginner guides](${canonical(guidesPath('en'))}) – Build the effect with one prompt and two optional follow-ups`,
    `- [Korean guides](${canonical(guidesPath('ko'))}) and [Japanese guides](${canonical(guidesPath('ja'))}) – The same guides with prompts in Korean and Japanese`,
    `- [Wonderworks Skills](${skillsRepo}) – Agent skills and installation instructions for 3D scenes and web interactions`,
    `- [All prompts](${canonical(guidesPath('en')+'prompts.md')})`,
    ...projects.map(p=>`- [${p.title}](${canonical(guidePath(p))}) – ${exercise(p).question} ${p.tech.join(", ")}`),
    '', '## Experiences', '',
    ...pages.map(({ work }) =>
      `- [${work.name}](${work.url}) – ${work.description} (${work.keywords.join(', ')})`),
    '',
  ].join('\n');
  return { gallery, experiment, pages, workshop, sitemap, robots, llms };
}
