// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Attribution, Work} from './catalog.ts';
import type {Group} from './tags.ts';
import type {LessonText} from './lessons.ts';
import {creditCaption} from './locales/credits.ts';
import * as en from './locales/en.ts';
import * as ko from './locales/ko.ts';
import * as ja from './locales/ja.ts';

type Same<T> = {[Key in keyof T]: string};
export type WorkText = {
  title: string; subtitle: string; description: string;
  specs: [string, string][];
  /** One name for each variant, only when there are several. */
  variants?: string[];
  /** The gesture hint in the settings panel, or one for each variant. */
  hint?: string | string[];
};
export type Locale = {
  page: Same<typeof en.page>; text: Same<typeof en.text>;
  live: Same<typeof en.live>; frame: Same<typeof en.frame>;
  guide: Same<typeof en.guide>;
  lessons?: Record<string, LessonText>;
  groups?: Record<Group, string>;
  /** Tags without an entry, such as Three.js, stay as they are. */
  tags?: Record<string, string>;
  attribution?: Record<Attribution['label'], string>;
  works?: Record<string, WorkText>;
};

export const languages = ['en', 'ko', 'ja'] as const;
export type Language = typeof languages[number];
export const locales: Record<Language, Locale> = {en, ko, ja};
export const languageNames: Record<Language, string> = {en: 'English', ko: '한국어', ja: '日本語'};
export const openGraph: Record<Language, string> = {en: 'en_US', ko: 'ko_KR', ja: 'ja_JP'};
export const homePath = (language: Language) => language === 'en' ? '/' : `/${language}/`;
export const guidesPath = (language: Language) => homePath(language) + 'guides/';

export const put = (template: string, values: object) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String((values as Record<string, unknown>)[key] ?? whole));

/** A new work appears in English until its text is added to locales/. */
export function translate(work: Work, language: Language): Work {
  const text = locales[language].works?.[work.id];
  if (!text) return work;
  const {title, subtitle, description, specs} = text;
  return {...work, title, subtitle, description, specs, license: creditCaption(work.license, language),
    variants: work.variants.map((variant, i) => ({...variant, name: text.variants?.[i] ?? title}))};
}

/** Works whose text or guide is absent, or that no longer have the same details as the English. */
export function untranslated(works: readonly Work[], language: Language) {
  const {works: all, lessons} = locales[language];
  return all ? works.filter(({id, specs, variants}) => !lessons?.[id] ||
    all[id]?.specs.length !== specs.length || (all[id].variants?.length ?? 1) !== variants.length).map(work => work.id) : [];
}

/** What explorer.ts reads from the page. */
export function liveWords(language: Language) {
  const {live, groups, tags} = locales[language];
  // A saved query should match the same tags after switching languages.
  const names = new Map<string, Set<string>>();
  for (const lang of languages) for (const [key,value] of Object.entries(locales[lang].tags ?? {})) {
    if (!names.has(key)) names.set(key,new Set());
    names.get(key)!.add(value);
  }
  const tagTerms = Object.fromEntries([...names].map(([tag,values])=>[tag,[...values]]));
  return {...live, groups: (groups ?? {}) as Partial<Record<Group, string>>, tags: tags ?? {}, tagTerms};
}
export type LiveWords = ReturnType<typeof liveWords> & { titles: string[][] };
