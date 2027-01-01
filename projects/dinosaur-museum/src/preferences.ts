// SPDX-License-Identifier: GPL-3.0-only
export type Profile = 'auto' | 'fast' | 'full';
export const names = { auto: '자동', fast: '경량', full: '고화질' };
const storageKey = 'fossil-valley.graphics';

export function readProfile(params: URLSearchParams): Profile {
  if (params.has('fast')) return 'fast';
  if (params.has('full')) return 'full';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'fast' || saved === 'full' || saved === 'auto') return saved;
  } catch {
    /* Private browsing can deny storage. */
  }
  return window.museumCompact ? 'fast' : 'auto';
}

export function compact(profile: Profile) {
  return (
    profile === 'fast' || (profile === 'auto' && (innerWidth <= 650 || navigator.hardwareConcurrency <= 4))
  );
}

export function remember(profile: Profile) {
  let persisted = false;
  try {
    localStorage.setItem(storageKey, profile);
    persisted = true;
  } catch {
    /* The active session still supports changes. */
  }
  // Explicit links win on entry. Retire that override after a manual change.
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('fast') || url.searchParams.has('full')) {
      url.searchParams.delete('fast');
      url.searchParams.delete('full');
      history.replaceState(history.state, '', url);
    }
  } catch {
    /* Some standalone viewers disallow history changes. */
  }
  return persisted;
}
