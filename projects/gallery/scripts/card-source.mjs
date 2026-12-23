// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each card carries the hash of its recording, so a replaced recording with a
// stale card fails the release check.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
export const fingerprint=file=>createHash('sha256').update(readFileSync(file)).digest('hex').slice(0,16);
export function sourceOf(card){
 if(!existsSync(card))return;
 return JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_entries','format_tags=comment',card])).format?.tags?.comment;
}
