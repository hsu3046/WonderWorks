// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {mount} from '../runtime/stage';
import {scenes} from './scenes';

export async function start(host:HTMLElement,id:string,title:string){
  if(!Object.hasOwn(scenes,id))throw Error('Unknown scene');
  return mount(host,scenes[id],title,'WebGL 2 · Simplified scene · Drag to look around');
}
