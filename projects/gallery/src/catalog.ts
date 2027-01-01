// SPDX-License-Identifier: GPL-3.0-only
import {tagsById, validateTags, type Tags} from './tags.ts';
import {published} from './published.ts';
import {novemberStudies} from './november.ts';
export interface Variant { id:string; name:string; image:string; path:string; preview:string; movie:string; }
export interface Attribution { label: 'Geodata' | 'Inspired by' | 'Original code by' | 'Web simulation by' | 'Folding data by' | 'Models and motion by' | 'Exhibition design by' | 'Created by' | 'Ink and paper observations' | 'Selected models via' | 'Textures' | 'Sound effects from'; name:string; url:string; }
export interface Project { highlight?:string; id:string; number:string; title:string; subtitle:string; year:string; color:string; image:string; description:string; tech:string[]; specs:[string,string][]; attribution:Attribution | null; license:string; variants:Variant[]; }
const original:Project[]=[
 {id:'shabon',highlight:'/media/previews/bubble-day.mp4',attribution:{"label": "Original code by", "name": "@akakuma0219", "url": "https://x.com/akakuma0219"},number:'01',title:'A Bubble’s Journey',subtitle:'A breath of spring.',year:'2026',color:'#bdcca1',image:'/media/previews/shabon-hq.jpg',description:'A breeze, a hillside, and iridescent bubbles. Wander through a sunlit landscape and touch the world to send bubbles into the air.',tech:['Three.js','WebGL','GLSL','Procedural world'],specs:[["Controls", "Touch to blow bubbles · Drag to look around"], ["Rendering", "Water · Depth of field · Bloom and iridescence"], ["World", "Procedural terrain and vegetation"]],license:'Adapted from supplied original code · Original license not supplied',variants:[{id:'shabon',movie:'/media/previews/shabon-hq.mp4',name:'A Bubble’s Journey',image:'/media/previews/shabon-hq.jpg',path:'/experiments/shabon/index.html',preview:'/experiments/shabon/index.html?preview=1'}]},
 {id:'ocean',attribution:{"label": "Inspired by", "name": "@xingor_dev", "url": "https://x.com/xingor_dev"},number:'02',title:'Silver Current',subtitle:'Twelve thousand lives. One current.',year:'2026',color:'#92dce6',image:'/media/previews/ocean-hq.jpg',description:'Dive into a shoal of 12,288 fish. Watch the school turn and gather as sunlight moves across scales, rocks, and the seabed.',tech:['Three.js','WebGPU','TSL / WGSL','TypeScript'],specs:[["Simulation", "12,288 fish · GPU flocking"], ["Lighting", "Sun shafts · Caustics · HDR bloom"], ["Controls", "Scroll to zoom · Drag to orbit"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'ocean',movie:'/media/previews/ocean-hq.mp4',name:'Silver Current',image:'/media/previews/ocean-hq.jpg',path:'/experiments/ocean/index.html',preview:'/experiments/ocean/index.html?preview=1'}]},
 {id:'jelly',highlight:'/media/previews/fruit-jelly.mp4',attribution:{"label": "Inspired by", "name": "@vib3coded", "url": "https://x.com/vib3coded"},number:'03',title:'Fruit Jelly',subtitle:'Go on. Give it a little squeeze.',year:'2026',color:'#ffa96c',image:'/media/previews/citrus-motion-hq.jpg',description:'Stretch a citrus slice and watch it spring back, or cut a watermelon into separate pieces. Two tactile experiences from Dani, powered by soft-body physics.',tech:['Three.js','WebGL2','XPBD physics','Multi-touch','Web Audio'],specs:[["Variations", "Citrus · Watermelon"], ["Physics", "Soft-body constraints and volume preservation"], ["Controls", "Pull and release · Adjust firmness · Cut the watermelon"], ["Sound", "Squish, wobble and slice · Muted by default"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'citrus',movie:'/media/previews/citrus-motion-hq.mp4',name:'Citrus',image:'/media/previews/citrus-motion-hq.jpg',path:'/experiments/jelly/citrus/index.html',preview:'/experiments/jelly/citrus/index.html?native=1&preview=1'},{id:'melon',movie:'/media/previews/melon-motion-hq.mp4',name:'Watermelon',image:'/media/previews/melon-motion-hq.jpg',path:'/experiments/jelly/melon/index.html',preview:'/experiments/jelly/melon/index.html?native=1&preview=1'}]},
 {id:'chroma',attribution:{"label": "Inspired by", "name": "@manwon_man", "url": "https://x.com/manwon_man"},number:'04',title:'Chroma in Motion',subtitle:'A little shape. A lot of possibility.',year:'2026',color:'#d8bcf3',image:'/media/previews/chroma-hq.jpg',description:'Watch soft gradients stretch, twist, and fold. Choose a movement, adjust the palette and tempo, then save a frame or share your settings.',tech:['Three.js','WebGL2','GLSL','Parametric motion','Web Audio'],specs:[["Movement", "Choose a pattern · Change the palette"], ["Controls", "Tempo · Elasticity · Twist · Count · Grain"], ["Capture", "Save a PNG · Share your settings"], ["Sound", "Three voices that swell with the shape · Muted by default"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'chroma',name:'Chroma in Motion',movie:'/media/previews/chroma-hq.mp4',image:'/media/previews/chroma-hq.jpg',path:'/experiments/chroma/index.html',preview:'/experiments/chroma/index.html?preview=1'}]},
 {id:'harbor',attribution:{"label": "Inspired by", "name": "@chetanankola", "url": "https://x.com/chetanankola"},number:'05',title:'Tidelight Harbor',subtitle:'A little light. A slower tide.',year:'2026',color:'#dcc492',image:'/media/previews/harbor-hq.jpg',description:'Visit a timber tea house at the edge of a quiet bay. Change the weather, steer a boat, or watch a humpback whale surface beneath the lantern light.',tech:['Three.js','Blender','GLSL water','glTF / GLB','Web Audio'],specs:[["World", "Timber tea house · Dock · Two wooden boats"], ["Atmosphere", "Five moods · Breeze · Haze · Lantern light"], ["Controls", "WASD to steer · Q for speed · Drag to look · Touch controls"], ["Wildlife", "Gulls · Leaping fish · Humpback whale"], ["Camera", "Overview · Boat follow · Pier walk · Whale watch"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'harbor',name:'Tidelight Harbor',movie:'/media/previews/harbor-hq.mp4',image:'/media/previews/harbor-hq.jpg',path:'/experiments/harbor/index.html',preview:'/experiments/harbor/index.html?preview=1'}]},
 {id:'foliage',attribution:{"label": "Inspired by", "name": "Pete (@_re_pete)", "url": "https://x.com/_re_pete"},number:'06',title:'Through the Seasons',subtitle:'A year passes. Every leaf remembers.',year:'2026',color:'#d8bb78',image:'/media/previews/foliage-winter-hq.jpg',description:'Watch 26,000 leaves bud, turn gold, and drift to the ground. Move through the seasons, change the weather, and watch sunlight pass through the canopy.',tech:['Three.js','GLSL instancing','Procedural botany','Web Audio'],specs:[["Seasons", "Spring buds · Summer leaves · Autumn drift · Winter snow"], ["Weather", "Clear skies · Rain · Storms · Snow · Day and night"], ["Controls", "Choose a variety · Orbit · Zoom"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'foliage',name:'Through the Seasons',movie:'/media/previews/foliage-winter-hq.mp4',image:'/media/previews/foliage-winter-hq.jpg',path:'/experiments/foliage/index.html',preview:'/experiments/foliage/index.html?preview=1'}]},
 {id:'pond',attribution:{"label": "Inspired by", "name": "@SouranyPhomhome", "url": "https://x.com/SouranyPhomhome"},number:'07',title:'Koi Pond',subtitle:'A small world, just beneath the surface.',year:'2026',color:'#bccb9e',image:'/media/previews/pond-dream-light-v2.jpg',description:'Explore a garden pond with three koi and two goldfish, a leaping frog, and drifting petals. Touch the water or dive beneath the surface to watch light catch their fins.',tech:['Three.js','Blender','GLSL water','PBR textures','GPU instancing','Web Audio'],specs:[["Water", "Reflections · Refraction · Moving caustics and ripples"], ["Wildlife", "3 koi · 2 goldfish · Leaping frog · Butterflies and pond insects"], ["Camera", "Garden · Waterline · Underwater · Lily pads"], ["Controls", "Change sunlight, rain, and breeze"], ["Sound", "Breeze, rain and water, above and below the surface · Muted by default"]],license:'Code: GNU GPL v3 · Fish: Nachat Aquarium (CC0) · Frog: ffish.asia / floraZia.com (CC BY 4.0) · Other scenery has separate terms',variants:[{id:'pond',name:'Koi Pond',movie:'/media/previews/pond-dream-light-v2.mp4',image:'/media/previews/pond-dream-light-v2.jpg',path:'/experiments/pond/index.html',preview:'/experiments/pond/index.html?preview=1'}]},
 {id:'lightning',attribution:{label:'Inspired by',name:'Jason Key (@key_vfx)',url:'https://x.com/key_vfx'},number:'08',title:'A Storm in Miniature',subtitle:'A small storm, held in wonder.',year:'2026',color:'#b4c6ef',image:'/media/previews/lightning-hq.jpg',description:'Watch a small storm gather inside a drifting cloud. Follow branching lightning toward a silver dome, trigger a strike, or pause to hold a flash of light.',tech:['Three.js','Volumetric GLSL','HDR bloom','Seeded branching'],specs:[["Cloud", "Drifting billows and internal flashes"], ["Lightning", "Stepped leaders · Tapered branches · Repeated strikes"], ["Controls", "Drag to orbit · Click to strike"], ["Sound", "Optional thunder · Muted by default"]],license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'lightning',name:'A Storm in Miniature',movie:'/media/previews/lightning-hq.mp4',image:'/media/previews/lightning-hq.jpg',path:'/experiments/lightning/index.html',preview:'/experiments/lightning/index.html?preview=1'}]},
 {id:'crawler',number:'09',title:'Web Crawler',subtitle:'A small appetite. An endless web.',year:'2026',color:'#c9ec8d',image:'/media/previews/crawler.jpg',description:'Give a wireframe spider a public web page to explore. Watch it step between the lines and eat words, invite more spiders, or follow a link to its next meal.',tech:['Canvas 2D','Inverse kinematics','Live web reader','TypeScript','Web Audio'],specs:[["Experience", "Enter a public URL · Click a word to offer a meal"], ["Colony", "One to three spiders · Word or sentence appetite"], ["Controls", "Adjust the pace · Pause · Add silk trails · Restore the page"], ["Source", "Public HTML reader · Original sample included"]],attribution:{label:'Inspired by',name:'༺ཧคlคฝคཊ༻ (@rybinfx)',url:'https://x.com/rybinfx'},license:'Code: GNU GPL v3 · AIB Inc.',variants:[{id:'crawler',name:'Web Crawler',movie:'/media/previews/crawler.mp4',image:'/media/previews/crawler.jpg',path:'/experiments/crawler/index.html',preview:'/experiments/crawler/index.html?preview=1'}]},
 {id:'skyglider',number:'10',title:'Flying Squirrel',subtitle:'Small paws. Boundless sky.',year:'2026',color:'#bed5bd',image:'/media/previews/skyglider.jpg',description:'Follow a furry glider from an old oak into an alpine valley. Fly past painted mountains, waterfalls, and a hillside castle, then land in a clearing, look around on foot and take off again.',tech:['Three.js','Skeletal animation','GLSL fur','Painted landscapes','Web Audio'],specs:[["Journey", "Run · Climb · Leap · Glide"], ["Controls", "WASD to walk or steer · Space to fly · L to land · Shift to run"], ["World", "Painted mountains · Waterfalls · Gardens · Castle · Day and night"], ["Camera", "Drag or arrow keys to look · Scroll to zoom"], ["Sound", "Orchestral music, rushing air, paw steps and waterfalls · Starts with your first key or click"]],attribution:{label:'Original code by',name:'AIB Inc.',url:'https://www.aib.vote'},license:'Code: GNU GPL v3 · AIB Inc. · Poly Haven: CC0 · Supplied scenery: separate asset rights · See source notices',variants:[{id:'skyglider',name:'Flying Squirrel',movie:'/media/previews/skyglider.mp4',image:'/media/previews/skyglider.jpg',path:'/experiments/skyglider/index.html',preview:'/experiments/skyglider/index.html?preview=1'}]},
 {id:'foil',number:'11',title:'Gilded Invitations',subtitle:'A picture, a shimmer, a little wonder.',year:'2026',color:'#d8bd84',image:'/media/previews/foil.jpg',description:'Turn a picture into a foil-printed keepsake. Tilt it toward the light, choose a wedding cover, and unfold a glossy photograph with a personal letter inside.',tech:['Three.js','Physical materials','Canvas image processing','TypeScript','Web Audio'],specs:[['Finish','Six foil colours · Six paper stocks · Photo gloss'],['Collection','Three wedding covers · A portrait inside'],['Controls','Drag to rotate · Tap to open · Write a letter'],['Keepsake','Save a PNG · Share a card link']],attribution:{label:'Inspired by',name:'@ann_nnng',url:'https://x.com/ann_nnng'},license:'Code: GNU GPL v3 · AIB Inc. · Original AI-generated wedding artwork',variants:[{id:'foil',name:'Gilded Invitations',movie:'/media/previews/foil.mp4',image:'/media/previews/foil.jpg',path:'/experiments/foil/index.html',preview:'/experiments/foil/index.html?preview=1'}]},
 {id:'bloom',number:'12',title:'Bouquet in Code',subtitle:'A link, in full bloom.',year:'2026',color:'#d9a5a4',image:'/media/previews/bloom.jpg',description:'Arrange a little bouquet and watch it bloom into a QR code. Choose gerberas, dianthus, alstroemeria, cosmos or a mixed bouquet in a glazed vase, find your colour story, and share a place that matters.',tech:['Three.js','Procedural flowers','QR encoding & verification','TypeScript','Web Audio'],specs:[['Bouquets','Gerberas · Dianthus · Alstroemeria · Cosmos · Florist’s mix'],['Palette','Five colour stories · Optional breeze'],['Controls','Drag to rotate · Tap to transform'],['Share','Verified QR PNG · Garden settings link']],attribution:{label:'Inspired by',name:'@ann_nnng',url:'https://x.com/ann_nnng'},license:'Code: GNU GPL v3 · AIB Inc. · jsQR: Apache-2.0',variants:[{id:'bloom',name:'Bouquet in Code',movie:'/media/previews/bloom.mp4',image:'/media/previews/bloom.jpg',path:'/experiments/bloom/index.html',preview:'/experiments/bloom/index.html?preview=1'}]},
 {id:'prism',number:'13',title:'Holographic Cards',subtitle:'Same card. Extraordinary light.',year:'2026',color:'#bfd0ac',image:'/media/previews/prism.jpg',description:'Bring your own trading card to a little light table. Explore nine shimmering foil finishes, tilt toward the light, and save a reflection worth keeping.',tech:['Three.js','Original GLSL','Image processing','TypeScript','Web Audio'],specs:[['Materials','Cosmos · Spectrum · Starlight · Crystalline · Contour · Gilded · Swirl · Bursts · Glitter'],['Input','Upload an image · Paste an image URL'],['Finish','Metal tint · Frame width · Intensity · Gloss · Scale · Full or reverse foil'],['Capture','Original comparison · Tilt · Save PNG']],attribution:{label:'Inspired by',name:'@davidhaz',url:'https://x.com/davidhaz'},license:'Code: GNU GPL v3 · AIB Inc. · Original AI-generated sample artwork',variants:[{id:'prism',name:'Holographic Cards',movie:'/media/previews/prism.mp4',image:'/media/previews/prism.jpg',path:'/experiments/prism/index.html',preview:'/experiments/prism/index.html?preview=1'}]},
 {id:'dearly',number:'14',title:'Letters in a Box',subtitle:'A little letter. A lasting feeling.',year:'2026',color:'#dcc6a2',image:'/media/previews/dearly.jpg',description:'Take a moment to write something that matters. Pick an illustrated stamp, seal an envelope, and watch a faded postmark settle into the paper. Keep your letters in a softly unfolding letterbox.',tech:['CSS 3D','Original SVG stamps','Web Audio','TypeScript'],specs:[['Stationery','Six illustrated stamps · Three paper colours'],['Ritual','Write · Stick a stamp · Seal · Postmark'],['Letterbox','Layered envelopes · Read · Save a text copy'],['Storage','Kept in this browser · No email delivery']],attribution:{label:'Inspired by',name:'@raffiki_art',url:'https://x.com/raffiki_art'},license:'Code: GNU GPL v3 · AIB Inc. · Original vector stamps',variants:[{id:'dearly',name:'Letters in a Box',movie:'/media/previews/dearly.mp4',image:'/media/previews/dearly.jpg',path:'/experiments/dearly/index.html',preview:'/experiments/dearly/index.html?preview=1'}]},
 {id:'cassette',number:'15',title:'Mixtape',subtitle:'A little tape. Endless light.',year:'2026',color:'#f0a8d2',image:'/media/previews/cassette.jpg',description:'Turn a translucent cassette in the light. Pink shifts to violet and blue across a printed label, the reels rewind behind the window, and every edge, screw and seam is there when you flip it over.',tech:['Three.js','Original GLSL','Physical materials','TypeScript','Web Audio'],specs:[['Tape','Rewind · Play · Stop · Auto-reverse at the end'],['Light','Holographic label · Translucent shell · Four tints'],['Controls','Drag to turn 360° · Scroll to zoom · R to reset'],['Keepsake','Name the label · Save a PNG']],attribution:{label:'Inspired by',name:'@ann_nnng',url:'https://x.com/ann_nnng'},license:'Code: GNU GPL v3 · AIB Inc. · Original procedural label artwork',variants:[{id:'cassette',name:'Mixtape',movie:'/media/previews/cassette.mp4',image:'/media/previews/cassette.jpg',path:'/experiments/cassette/index.html',preview:'/experiments/cassette/index.html?preview=1'}]},
 {"id": "golden-temple", "number": "16", "title": "When the Maples Burn", "subtitle": "An old temple beneath a canopy of scarlet.", "year": "2026", "color": "#d8b671", "image": "/media/previews/golden-temple.png", "description": "Explore an ornate Japanese temple in golden-hour light. Drift past pagodas, lanterns and a reflecting pond in a richly detailed world created entirely with procedural geometry and shaders.", "tech": ["Three.js", "Procedural geometry", "GLSL materials", "Planar reflections", "Web Audio"], "specs": [["World", "Pagodas · Temple halls · Lanterns · Garden pond"], ["Controls", "Drag to orbit · 1–0 select shots · Space to pause"], ["Quality", "Balanced adaptive resolution · High detail"], ["Sound", "Pines, wind bells and a distant temple bell · Muted by default"], ["Original creator", "@LexnLin · MIT source"]], "attribution": {"label": "Original code by", "name": "@LexnLin", "url": "https://x.com/LexnLin"}, "license": "Original: MIT · Leon Lin (@LexnLin). Local adaptations: GNU GPL v3 · AIB Inc.",  "variants": [{"id": "golden-temple", "name": "When the Maples Burn", "movie": "/media/previews/golden-temple.mp4", "image": "/media/previews/golden-temple.png", "path": "/experiments/golden-temple/index.html", "preview": "/experiments/golden-temple/index.html"}]},
 {
  id:'origami', number:'17', title:'A Wish in Every Fold', subtitle:'A Japanese paper crane carries a wish.',
  year:'2026', color:'#dce0d9', image:'/media/previews/origami.jpg',
  description:'Fold a traditional paper crane in 52 steps. Pause inside a fold, rotate the paper to inspect the layers, and choose a colour and pattern for your sheet.',
  tech:['Three.js','TypeScript','Origami geometry','Web Audio'],
  specs:[['Lesson','52 steps · One square sheet'],['Controls','Scrub to a fold · Drag to orbit · 1–10× playback'],['Paper','Colour and pattern controls · PNG export']],
  attribution:{label:'Folding data by',name:'FoldLab contributors',url:'https://github.com/FoldLab/fold-spec'}, license:'Implementation: GPL v3 · AIB Inc. · FoldLab geometry: MIT',
  variants:[{id:'origami', name:'A Wish in Every Fold', image:'/media/previews/origami.jpg', movie:'/media/previews/origami.mp4', path:'/experiments/origami/index.html', preview:'/experiments/origami/index.html'}]
 },
 ...novemberStudies,
 {
  id:'afterglow', number:'28', title:'Before the Last Light Fades', subtitle:'A sunset drive around the lake.',
  year:'2026', color:'#ffc58e', image:'/media/previews/afterglow.jpg',
  description:'Follow the lake past a lighthouse, a red arch bridge and wooded bends. Steer at your own pace or let the car follow the road as the piano plays.',
  tech:['WebGPU','WGSL','Web Audio','Volumetric lighting'],
  specs:[['Drive','3.07 km circuit · WebGPU required'],['Controls','Space or ↑ to accelerate · ↓ to brake · ← → to steer'],['View','Drag to look around · G for map · R to reset · P to pause']],
  attribution:{label:'Inspired by',name:'Dominik Kundel (@dkundel)',url:'https://x.com/dkundel'},
  license:'Code: GNU GPL v3 · AIB Inc.',
  variants:[{id:'afterglow',name:'Before the Last Light Fades',image:'/media/previews/afterglow.jpg',movie:'/media/previews/afterglow.mp4',path:'/experiments/afterglow/index.html',preview:'/experiments/afterglow/index.html'}]
 },
  {
    id: 'koenji',
    number: '29',
    title: 'Seeing Her Again',
    subtitle: 'Kōenji Station · 17:23',
    color: '#e1ae76',
    year: '2026',
    attribution: {label: 'Inspired by', name: '@norio', url: 'https://x.com/norio'},
    image: '/media/previews/koenji.jpg',
    license: 'Local implementation: GNU GPL v3 · AIB Inc. · Music used by permission',
    variants: [{
      id: 'koenji', name: 'Seeing Her Again', image: '/media/previews/koenji.jpg',
      movie: '/media/previews/koenji.mp4', path: '/experiments/november/koenji/index.html',
      preview: '/experiments/november/koenji/index.html',
    }],
    tech: ['Three.js', 'Instanced geometry', 'Web Audio'],
    description:
      'A train breaks the stillness at Kōenji. Turn from the sunset and run alongside the carriages to see her again at the first door.',
    specs: [
      ['Running time', '30.35 seconds'],
      ['Playback', 'Drag to look around · Scrub · Pause · Sound'],
    ],
  },
  study({
    id:'watershed', number:'30', title:'Dreaming of the Amazon', subtitle:'An imagined flight from icy gorges to tropical waters.',
    color:'#83c8c8',
    description:'Follow the water down through the mountains and out to the coast. Drag to look across the ridges as the camera descends.',
    tech:['WebGL2','GLSL','Procedural terrain','Web Audio'],
    specs:[['Flight','40-second loop'],['Controls','Drag to look · Space to pause · R to reset'],['Music','First Light']],
    attribution:{label:'Inspired by',name:'Leon Lin (@LexnLin)',url:'https://x.com/LexnLin'},
    license:'Code: GNU GPL v3 · AIB Inc. · See source notices',
  }),
  study({
    id:'canopy', number:'31', title:'Under the Canopy', subtitle:'A quiet encounter in the branches.',
    color:'#b2bf85',
    description:'Find an owl among the leaves. Watch its feathers shift and listen for the sounds of the forest around it.',
    tech:['Three.js','WebGL2','Web Audio'],
    specs:[['Scene','18-second loop · Procedural owl'],['Controls','Drag to look · R to center · Space to pause']],
    attribution:{label:'Original code by',name:'AIB Inc.',url:'https://www.aib.vote/'}, license:'Code: GNU GPL v3 · AIB Inc.',
  }),
  study({
    id:'christmas', number:'32', title:'Santa’s Visit — A Pop-Up Book', subtitle:'A paper village unfolds on Christmas Eve.',
    color:'#e0a68b',
    description:'Open the cover and watch a paper village rise from the pages. Follow the story in English or switch to Korean captions.',
    tech:['Three.js','WebGL2','Paper animation'],
    specs:[['Story','52 seconds'],['Controls','Press the cover to begin · Toggle captions']],
    attribution:{label:'Inspired by',name:'Shikhar (@xikhar)',url:'https://x.com/xikhar'},
    license:'Code: GNU GPL v3 · AIB Inc. · Papercraft: MIT',
  }),
  study({
    id:'kyoto', number:'33', title:'Midnight Rush over Kyoto', subtitle:'Race above rainlit rooftops and rivers.',
    color:'#afadf5',
    description:'Fly above the wet streets of Kyoto. Pause the flight to look between buildings modeled from the city’s PLATEAU data.',
    tech:['WebGPU','WGSL','PLATEAU'],
    specs:[['Flight','37 seconds per lap · WebGPU required'],['Controls','Drag or arrow keys to look · Space to pause · WASD to move while paused · Shift for fast flight on or off']],
    attribution:{label:'Inspired by',name:'にく (@29meat_ai)',url:'https://x.com/29meat_ai'},
    license:'Code: GNU GPL v3 · AIB Inc. · PLATEAU Kyoto City · See source notices',
  }),
  study({
    id:'gyeongbokgung', number:'34', title:'Gyeongbokgung in 1889', subtitle:'Inside the royal palace of late Joseon.',
    color:'#d6a58b',
    description:'Explore the palace courtyards and gardens while the soundtrack continues. Bells, stone chimes and ritual singing accompany a day at the Joseon palace.',
    tech:['Three.js','Blender','3D reconstruction'],
    specs:[['Tour','60 seconds · Ten chapters · Video fallback'],['Explore','Walk at eye level · WASD or right-drag to move · Shift toggles a faster walk · V or the map button to see the palace from above, then click a place to walk there'],['Controls','Drag or arrow keys to look · Scroll or pinch to zoom · Play button or Space switches between tour and walk'],['Palace archive','In Settings, choose a photograph or plan to read its history and start the tour there']],
    attribution:{label:'Inspired by',name:'@sharifshameem',url:'https://x.com/sharifshameem'},
    license:'Code: GNU GPL v3 · AIB Inc. · Music: National Gugak Center · KOGL Type 1',
  }),
];

function study(entry: Omit<Project, 'year' | 'image' | 'variants'>): Project {
  const {id, title} = entry;
  const path = '/experiments/' + id + '/index.html';
  const media = '/media/previews/' + id;
  const image = media + '.jpg';
  return {...entry, year:'2026', image,
    variants:[{id, name:title, image, movie:media + '.mp4', path, preview:path}]};
}

export type Work = Project & {aliases?:readonly string[]; tags: Tags; requiresWebGPU?:boolean; standalone?:boolean};
export const additions = published(original.length);
const registry: Work[] = [
  ...original.map(project => ({...project, requiresWebGPU:['ocean','afterglow','pendulum','kyoto'].includes(project.id), tags: tagsById[project.id]!})),
  ...additions,
];
// Each line is a desktop triptych. Keep accession numbers independent of placement.
const hanging = [
  'gyeongbokgung', 'golden-temple', 'harbor',
  'koenji', 'tension', 'canopy',
  'lightning', 'commerce-globe', 'afterglow',
  'whiteout', 'abduction', 'quarantine',
  'last-train', 'watershed', 'kyoto',
  'ocean', 'shabon', 'pendulum',
  'christmas', 'aquarium', 'pond',
  'foliage', 'skyglider', 'cocoon',
  'membrane', 'crawler', 'jelly',
  'bloom', 'foil', 'prism',
  'chroma', 'origami', 'dearly',
  'cassette', 'cd-collection',
];
const positions = new Map(hanging.map((id, index) => [id, index]));
// Stable sort keeps new releases visible in registry order until curated.
export const projects = registry.sort((a,b) =>
  (positions.get(a.id) ?? hanging.length) - (positions.get(b.id) ?? hanging.length)
);
const ids = new Set<string>();
for(const work of projects){
  validateTags(work.id,work.tags);
  if(ids.has(work.id))throw Error('Duplicate project ID: '+work.id);
  ids.add(work.id);
}

export function sourceFolder(project: Project): string {
  if (project.id === 'ocean') return 'projects/fish';
  if (project.id === 'pendulum') return 'projects/november/public/pendulum-runtime';
  const group = project.variants[0].path.startsWith('/experiments/november/') ? 'november/' : '';
  return 'projects/' + group + project.id;
}

export function sourceURL(project: Project): string {
  return 'https://github.com/hsu3046/WonderWorks/tree/main/' + sourceFolder(project);
}
