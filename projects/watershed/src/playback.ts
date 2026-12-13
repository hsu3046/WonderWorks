// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, duration } from './flight.ts'

export function startTime(value: string | null) {
  const t = Number(value ?? 28)
  return Number.isFinite(t) ? clamp(t, 0, duration - 0.001) : 28
}

// Keep pacing separate from the flight clock. A missed presentation deadline
// can skip a draw but never changes the camera speed or queues catch-up renders.
export class Pacing {
  private deadline = 0
  private last = 0
  private window = 0
  private count = 0
  scale = 1
  reset() {
    this.deadline = this.last = this.window = this.count = 0
  }
  frame(now: number, force: boolean) {
    if (!force && now + 0.85 < this.deadline) return null
    const elapsed = this.last ? Math.max(0, now - this.last) : 0
    const interval = 1000 / 60
    if (!this.deadline || force) this.deadline = now
    this.deadline += Math.max(1, Math.floor((now + 0.85 - this.deadline) / interval) + 1) * interval
    this.last = now
    if (force || elapsed === 0) return elapsed
    this.window += elapsed
    this.count++
    if (this.window >= 1200) {
      const ms = this.window / this.count
      if (ms > 22) this.scale = Math.max(0.56, this.scale - 0.11)
      else if (ms < 17.8) this.scale = Math.min(1, this.scale + 0.045)
      this.count = this.window = 0
    }
    return elapsed
  }
}
