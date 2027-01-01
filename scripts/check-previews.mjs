// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {projects} from '../projects/gallery/src/catalog.ts';
import {fingerprint,sourceOf} from '../projects/gallery/scripts/card-source.mjs';

const dir=resolve(import.meta.dirname,'../projects/gallery/public/media/previews');
const variants=projects.flatMap(p=>p.variants);
const clips=[...variants.map(v=>v.movie),...projects.flatMap(p=>p.highlight?[p.highlight]:[])];
const files=clips.map(path=>path.split('/').pop());
const formats=new Map([
  ['abduction.mp4',[12,30]],
  ['afterglow.mp4',[12,30]],
  ['aquarium.mp4',[12,30]],
  ['bloom.mp4',[18,30]],
  ['bubble-day.mp4',[9,60]],
  ['canopy.mp4',[12,30]],
  ['cassette.mp4',[10,60]],
  ['cd-collection.mp4',[15,30]],
  ['christmas.mp4',[12,30]],
  ['chroma-hq.mp4',[12,30]],
  ['citrus-motion-hq.mp4',[3,60]],
  ['cocoon.mp4',[12,30]],
  ['commerce-globe.mp4',[12,60]],
  ['crawler.mp4',[12,30]],
  ['dearly.mp4',[8,60]],
  ['formicarium.mp4',[30,60]],
  ['dinosaur-museum.mp4',[30,30]],
  ['jiwon-cafe.mp4',[30,60]],
  ['foil.mp4',[12,60]],
  ['foliage-winter-hq.mp4',[12,30]],
  ['fruit-jelly.mp4',[6,60]],
  ['golden-temple.mp4',[16,30]],
  ['gyeongbokgung.mp4',[30,60]],
  ['harbor-hq.mp4',[15,60]],
  ['koenji.mp4',[20,30]],
  ['kyoto.mp4',[12,30]],
  ['last-train.mp4',[12,30]],
  ['lightning-hq.mp4',[12,30]],
  ['melon-motion-hq.mp4',[3,60]],
  ['membrane.mp4',[12,30]],
  ['ocean-hq.mp4',[12,30]],
  ['origami.mp4',[26,30]],
  ['pendulum.mp4',[12,30]],
  ['pond-dream-light-v2.mp4',[22,30]],
  ['prism.mp4',[18,30]],
  ['quarks-to-cosmos.mp4',[30,30]],
  ['moonlit-river.mp4',[30,30]],
  ['fog-mountain.mp4',[30,30]],
  ['bukchon-alley.mp4',[30,30]],
  ['motion-reel.mp4',[30,30]],
  ['marble-post.mp4',[30,30]],
  ['chromatography.mp4',[30,30]],
  ['skyline.mp4',[30,30]],
  ['world-tree.mp4',[30,30]],
  ['gacha-yokocho.mp4',[30,60]],
  ['plush-parlor.mp4',[30,60]],
  ['pisa.mp4',[30,60]],
  ['handcraft.mp4',[30,60]],
  ['chameleon.mp4',[30,60]],
  ['good-dog.mp4',[30,60]],
  ['kuroshio.mp4',[30,60]],
  ['heel-walk.mp4',[32,60]],
  ['paragliding.mp4',[30,60]],
  ['karst.mp4',[30,24]],
  ['small-hours.mp4',[30,60]],
  ['labyrinth.mp4',[30,60]],
  ['parallax.mp4',[30,30]],
  ['reefbreak.mp4',[30,60]],
  ['quarantine.mp4',[9,60]],
  ['shabon-hq.mp4',[3,60]],
  ['skyglider.mp4',[12,30]],
  ['soft-serve.mp4',[30,30]],
  ['studio-8277.mp4',[12,30]],
  ['tension.mp4',[15,60]],
  ['watershed.mp4',[12,30]],
  ['whiteout.mp4',[12,30]],
]);
assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.mp4')).sort(),files.toSorted());
const cards=resolve(dir,'../cards');
assert.deepEqual(readdirSync(cards).filter(f=>f.endsWith('.mp4')).sort(),files.toSorted(),
  'Run node projects/gallery/scripts/encode-cards.mjs');
let size=0,cardSize=0;
for(const name of files){
  const file=resolve(dir,name);
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',file]));
  assert.equal(streams.length,1,name);
  const {codec_name,width,height,pix_fmt,avg_frame_rate,nb_frames,duration}=streams[0];
  // FFprobe names full-range JPEG input yuvj420p and limited-range yuv420p.
  assert.match(pix_fmt,/^yuvj?420p$/,name);
  const [seconds,fps]=formats.get(name);
  assert.deepEqual([codec_name,width,height,avg_frame_rate,+nb_frames,+duration],
    ['h264',1200,800,fps+'/1',fps*seconds,seconds],name);
  const data=readFileSync(file);
  const moov=data.indexOf('moov');
  assert.ok(moov>0&&moov<data.indexOf('mdat'),name+' must support fast start');
  size+=data.length;
  const card=resolve(cards,name);
  const small=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',card])).streams;
  assert.equal(small.length,1,name);
  assert.deepEqual([small[0].codec_name,small[0].width,small[0].height,small[0].avg_frame_rate,+small[0].nb_frames],
    ['h264',720,480,fps+'/1',fps*seconds],'Card '+name);
  assert.equal(sourceOf(card),fingerprint(file),name+' changed. Run node projects/gallery/scripts/encode-cards.mjs');
  const bytes=readFileSync(card),start=bytes.indexOf('moov');
  assert.ok(start>0&&start<bytes.indexOf('mdat'),'Card '+name+' must support fast start');
  assert.ok(bytes.length<4_500_000,'Card '+name+' is too heavy for the grid');
  cardSize+=bytes.length;
}
console.log(projects.length,'works,',files.length,'silent previews,',(size/1048576).toFixed(1),'MiB, cards',(cardSize/1048576).toFixed(1),'MiB');
