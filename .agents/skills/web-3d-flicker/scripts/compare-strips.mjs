#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { openSync, readSync, closeSync } from 'node:fs';

const help = `같은 경로에서 선만 숨긴 배경을 빼고 가느다란 물체의 떨림과 대비를 비교합니다.
Node 22 이상과 ffmpeg가 필요합니다. 0부터 연속된 같은 해상도의 불투명 PNG를 쓰세요.

node scripts/compare-strips.mjs --background 'empty-%03d.png' --crop 20,8,32,80 --frames 12 'before-%03d.png' 'after-%03d.png'

--background  대상만 숨긴 배경 경로. 모든 장면의 시간과 카메라가 일치해야 합니다.
--crop        왼쪽 x,위 y,폭,높이. 모든 프레임에서 선 전체 폭이 들어오는 좁은 구역입니다.
--frames      연속 프레임 수. 2장 이상이며 요청한 장수만 검사합니다.
--horizontal  가로로 긴 선을 세로 방향으로 합산합니다. 기본은 세로선입니다.
--help        이 도움말을 표시합니다.

파일명에 %d 또는 %03d 같은 숫자 자리를 한 곳만 두세요. 마지막에 비교할 경로를 나열합니다.
결과는 8비트 RGB의 밝기 근삿값을 한 단면에서 합한 뒤 단면과 프레임에 걸쳐 평균한 값입니다.
변화가 작아져도 대비까지 사라졌다면 눈으로 확인하세요. 자동 합격 기준은 없습니다.`;

function fail(reason) { throw new Error(reason); }
function run() {
  const {values,positionals} = parseArgs({allowPositionals:true,options:{
    help:{type:'boolean'}, horizontal:{type:'boolean'}, crop:{type:'string'},
    frames:{type:'string'}, background:{type:'string'}
  }});
  if (values.help) return console.log(help);
  const n = Number(values.frames), box = (values.crop ?? '').split(',').map(Number);
  if (!values.background || !positionals.length || !Number.isSafeInteger(n) || n < 2 ||
      !/^\d+,\d+,\d+,\d+$/.test(values.crop ?? '') || !box.every(Number.isSafeInteger) ||
      !box[2] || !box[3]) fail('배경, 비교 대상, 사각형, 프레임 수를 지정하세요. --help에 예시가 있습니다.');
  const [x,y,w,h] = box, size = w*h*n*3;
  if (size > 64*1024**2) fail('한 묶음이 RGB 64MiB를 넘습니다. 구역이나 프레임 수를 줄여 주세요.');
  let dim;
  function read(pattern) {
    const match = /%(?:0([1-9]\d?))?d/.exec(pattern);
    if (!match || pattern.split('%').length !== 2 || !/\.png$/i.test(pattern))
      fail('경로마다 %d 또는 %03d 형식 하나와 .png 확장자를 쓰세요.');
    for (let i=0;i<n;i++) {
      const path = pattern.replace(match[0], String(i).padStart(Number(match[1] ?? 0),'0'));
      const header = Buffer.alloc(24);
      let fd;
      try {
        fd = openSync(path,'r');
        readSync(fd,header,0,24,0);
      } catch {
        fail(path+' 파일을 열 수 없습니다. 0부터 빠짐없이 준비하세요.');
      } finally {
        if (fd!==undefined) closeSync(fd);
      }
      if (header.toString('hex',0,8)!=='89504e470d0a1a0a') fail(path+' 파일을 PNG로 저장하세요.');
      const width=header.readUInt32BE(16), height=header.readUInt32BE(20);
      dim ??= [width,height];
      if (dim[0]!==width || dim[1]!==height) fail(path+'의 해상도를 배경과 맞추세요.');
      if (x+w>width || y+h>height) fail('영역이 이미지를 벗어납니다. --crop을 조정하세요.');
    }
    const args = ['-nostdin','-v','error','-xerror','-f','image2','-start_number','0','-i',pattern,
      '-frames:v',String(n),'-vf',`format=rgb24,crop=${w}:${h}:${x}:${y}`,
      '-pix_fmt','rgb24','-f','rawvideo','pipe:1'];
    const r = spawnSync('ffmpeg',args,{maxBuffer:size+1048576});
    if (r.error?.code==='ENOENT') fail('ffmpeg를 설치하고 PATH에서 실행되는지 확인하세요.');
    if (r.status!==0 || r.stdout?.length!==size) fail('무손실 PNG의 크기와 ffmpeg 설치를 확인하세요. '+(r.stderr?.toString().trim() || r.error || ''));
    return r.stdout;
  }
  const bg = read(values.background), lines = values.horizontal ? w : h;
  console.log(`${n}장 · ${w}×${h}px · ${lines}개 단면 · ${values.horizontal?'가로선':'세로선'} · 앞에서부터 요청한 구간만 비교`);
  for (const path of positionals) {
    const pixels = read(path), prev = new Float64Array(lines), sums = new Float64Array(lines);
    let motion=0, contrast=0;
    for (let frame=0,k=0;frame<n;frame++) {
      sums.fill(0);
      for (let j=0;j<h;j++) for (let i=0;i<w;i++,k+=3) {
        const d = .2126*(pixels[k]-bg[k]) + .7152*(pixels[k+1]-bg[k+1]) + .0722*(pixels[k+2]-bg[k+2]);
        contrast+=Math.abs(d);
        sums[values.horizontal?i:j]+=d;
      }
      for (let l=0;l<lines;l++) {
        if (frame) motion+=Math.abs(sums[l]-prev[l]);
        prev[l]=sums[l];
      }
    }
    console.log(`${path}   밝기 변화 ${(motion/((n-1)*lines)).toFixed(2)}   대비 ${(contrast/(n*lines)).toFixed(2)}`);
  }
}
try {run();} catch(error) {console.error(error.message);process.exitCode=1;}
