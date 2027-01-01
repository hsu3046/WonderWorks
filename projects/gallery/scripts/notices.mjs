// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const repo='https://github.com/hsu3046/WonderWorks';
const read=async path=>(await readFile(resolve(root,path),'utf8')).trim();
const licenses=[
  ['Handcraft · Kevin Ngo','projects/handcraft/public/Handcraft-LICENSE.txt'],
  ['Original Wonderworks code · GPL-3.0-only','LICENSE'],
  ['TreeGen Studio · ProcThreeTree v2.12.1 · SamG-Coder and contributors','projects/pond/public/TreeGen-LICENSE.txt'],
  ['Three.js','projects/fish/node_modules/three/LICENSE'],
  ['Three.js · Fruit Jelly bundled version','projects/jelly/vendor/LICENSE'],
  ['Phosphor Icons','projects/gallery/src/icons/LICENSE'],
  ['When the Maples Burn · original Golden Temple','projects/golden-temple/LICENSE'],
  ['Cathedral Pendulums · original Pendulum','projects/november/public/pendulum-runtime/LICENSE'],
  ['Silk and Spiders · web solver, weather and garden','projects/november/tension/vendor/LICENSE'],
  ['A Wish in Every Fold · FoldLab','projects/origami/vendor/LICENSE-FoldLab.txt'],
  ['Santa’s Visit · papercraft','projects/christmas/vendor/LICENSE'],
  ['Bouquet in Code · node-qrcode','projects/bloom/node_modules/qrcode/license'],
  ['Bouquet in Code · dijkstrajs','projects/bloom/node_modules/dijkstrajs/LICENSE.md'],
  ['Bouquet in Code · jsQR 1.4.0 (Apache-2.0)','projects/bloom/node_modules/jsqr/LICENSE'],
  ['Fruit Jelly · Maru Buri','projects/jelly/assets/MaruBuri-LICENSE.txt'],
];
const records=[
  ['Koi Pond · models','pond/public/models/ATTRIBUTION.md'],
  ['Koi Pond · textures','pond/public/textures/ATTRIBUTION.md'],
  ['Flying Squirrel · scenery','skyglider/public/assets/ATTRIBUTION.md'],
  ['Gyeongbokgung in 1889','gyeongbokgung/SOURCE_NOTICE.md'],
  ['Studio 8277','studio-8277/SOURCE_NOTICE.md'],
  ['From Quarks to the Cosmos','quarks-to-cosmos/SOURCE_NOTICE.md'],
  ['Soft Serve','soft-serve/SOURCE_NOTICE.md'],
  ['Moonlit River','moonlit-river/SOURCE_NOTICE.md'],
  ['Mountain Fog','fog-mountain/SOURCE_NOTICE.md'],
  ['Dusk in a Bukchon Alley','bukchon-alley/SOURCE_NOTICE.md'],
  ['Twenty Ways to Move','motion-reel/SOURCE_NOTICE.md'],
  ['Pythagora Switch','marble-post/SOURCE_NOTICE.md'],
  ['Ink Flow Simulator','chromatography/SOURCE_NOTICE.md'],
  ['The World’s Tallest Structures','skyline/SOURCE_NOTICE.md'],
  ['Gacha Yokocho','gacha-yokocho/SOURCE_NOTICE.md'],
  ['Plush Parlor','plush-parlor/SOURCE_NOTICE.md'],
  ['Galileo’s Drop','pisa/SOURCE_NOTICE.md'],
  ['Handcraft','handcraft/SOURCE_NOTICE.md'],
  ['Chameleon','chameleon/SOURCE_NOTICE.md'],
  ['Good Dog','good-dog/SOURCE_NOTICE.md'],
  ['Kuroshio','kuroshio/SOURCE_NOTICE.md'],
  ['Heel to Toe','heel-walk/SOURCE_NOTICE.md'],
  ['Fossil Valley','dinosaur-museum/SOURCE_NOTICE.md'],
  ['Fossil Valley · Asset notices','dinosaur-museum/public/THIRD_PARTY.txt'],
  ['Coffee by the Window','jiwon-cafe/SOURCE_NOTICE.md'],
  ['Coffee by the Window · ICT-FaceKit','jiwon-cafe/licenses/ICT-FaceKit.txt'],
  ['Coffee by the Window · GNM','jiwon-cafe/licenses/GNM.txt'],
  ['Formicarium','formicarium/SOURCE_NOTICE.md'],
  ['Highline','paragliding/SOURCE_NOTICE.md'],
  ['Small Hours','small-hours/SOURCE_NOTICE.md'],
  ['Where Water Sleeps','karst/SOURCE_NOTICE.md'],
  ['The Labyrinth of Minos','labyrinth/SOURCE_NOTICE.md'],
  ['Parallax','parallax/SOURCE_NOTICE.md'],
  ['Reefbreak','reefbreak/SOURCE_NOTICE.md'],
  ['Christmas Beneath the World Tree','world-tree/SOURCE_NOTICE.md'],
  ['The World’s Tallest Structures · third-party libraries','skyline/docs/THIRD_PARTY.txt'],
  ['Midnight Rush over Kyoto','kyoto/SOURCE_NOTICE.md'],
  ['Santa’s Visit — A Pop-Up Book','christmas/SOURCE_NOTICE.md'],
  ['Aquarium and Koi Pond · Nachat Aquarium','aquarium/SOURCE_NOTICE.md'],
];

export async function notices(){
  const sections=[
    'Wonderworks · Code and asset notices\n\nOriginal code © 2026 AIB Inc. (https://www.aib.vote) · GPL-3.0-only.'+
    '\nThe GPL covers AIB contributions. External works and recordings retain separate terms.'+
    '\nSource and build scripts: '+repo+'\nProject credits: '+repo+'/blob/main/projects/gallery/CREDITS.md'+
    '\nMedia notes: '+repo+'/blob/main/projects/gallery/SOURCE_NOTICE.md',
    'A Bubble’s Journey · Original code by @akakuma0219. The supplied archive included no license. No redistribution permission is implied.',
    'Seeing Her Again · “Collision” excerpt used by permission. Music rights remain with the owner.',
    'Koi Pond and Aquarium · Nachat Aquarium kits · CC0 1.0 Universal\nhttps://creativecommons.org/publicdomain/zero/1.0/',
    'Before the Last Light Fades · Road sound adapted from Highway drive interior by gecop (CC0)\nhttps://freesound.org/people/gecop/sounds/521766/',
    'Seaside Skate · Wheels cut from Freesound 398883 by PHetish (CC0)\nhttps://freesound.org/s/398883/',
    'Zombie Ward · Shot cut from Freesound 402789 by acidsnowflake, one groan from Freesound 196723 by PaulMorek (CC0)\nhttps://freesound.org/s/402789/\nhttps://freesound.org/s/196723/',
    'Golden Temple · Small wind bell cut from Bronze Bell 1, BigSoundBank (CC0)\nhttps://bigsoundbank.com/bronze-bell-1-s2703.html',
    'Generated sound effects · Mirelo SFX 2.0 via Higgsfield, in Seaside Skate, Zombie Ward, Flying Squirrel, Through the Seasons and Golden Temple, and Seed Audio 1.5 via Higgsfield for one groan in Zombie Ward. The GPL does not cover them. See the media notes.',
    'Generated scores · ElevenLabs Music v2.5 via Higgsfield. See the media notes for individual titles and recordings.',
  ];
  for(const [title,path,heading] of records){
    const source=await read('projects/'+path);
    if(heading && !source.includes(heading))throw Error('Missing credit section in '+path);
    const body=heading ? source.slice(source.indexOf(heading)) : source;
    const url=repo+'/blob/main/projects/'+path;
    sections.push(title+'\n'+url+'\n\n'+body.replace(/\]\((?!https?:)([^)]+)\)/g,(_,ref)=>']('+new URL(ref,url).href+')'));
  }
  // Three.js ships meshoptimizer as a separate MIT component with its own copyright.
  const header=await read('projects/golden-temple/node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js');
  const author=header.match(/^\/\/ (Copyright .*Arseny Kapoulkine.*)$/m)?.[1];
  if(!author || !header.startsWith('// This file is part of meshoptimizer library and is distributed under the terms of MIT License.'))throw Error('Review meshoptimizer attribution');
  const decoder=await read('projects/fish/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
  if(!decoder.startsWith(header.split('\n').slice(0,2).join('\n')))throw Error('Review meshoptimizer decoder attribution');
  // Use the MIT terms with the copyright notice from both meshoptimizer modules.
  const mit=await read('projects/gallery/src/icons/LICENSE');
  sections.push('meshoptimizer\n\n'+mit.replace(/^Copyright .*$/m,()=>author));
  for(const [title,path] of licenses)sections.push(title+'\n\n'+await read(path));
  return sections.join('\n\n────────────────────────────────────────\n\n')+'\n';
}
