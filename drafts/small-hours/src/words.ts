// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Place} from './place';

export type Language = 'ko' | 'en' | 'ja';
export type RoomName = Place['name'];
export const rooms: readonly RoomName[] = ['kitchen', 'living'];
interface RoomWords {
  room: string; name: string; line: string; loading: string; guide: string;
  /** On the button that leads there. */
  go: string;
  done: string; some: (n: number) => string; all: string;
}
export interface Words {
  title: string; start: string; failed: string; rooms: Record<RoomName, RoomWords>; choose: string;
  keys: readonly (readonly [key: string, what: string])[]; touch: string;
  auto: string; manual: string; sound: string; mute: string; photo: string; saved: string; language: string; help: string;
  gas: string; back: string; boost: string; steer: string;
  stars: (n: number) => string; resume: string; again: string;
  lift: string; liftTouch: string; view: string;
}
export const words: Record<Language, Words> = {
  ko: {
    title: '작은 새벽', start: '태엽 감기', failed: '장면을 시작하지 못했습니다. WebGL 2를 지원하는 브라우저에서 다시 열어 주세요.', choose: '방 고르기',
    rooms: {
      kitchen: {
        room: '부엌', name: 'Small Hours', line: '모두 잠든 부엌, 태엽 자동차가 달리기 시작합니다.', loading: '부엌에 불을 켜는 중', go: '부엌으로', guide: '별사탕을 모아 창가의 오르골까지 달려가세요',
        done: '오르골이 연주를 시작합니다', some: n => `별사탕 ${n}개, 열두 마디 중 ${n}마디가 돌아왔습니다`, all: '별사탕을 모두 모아 곡이 완성됐습니다',
      },
      living: {
        room: '거실', name: 'Small Hours', line: '불씨만 남은 거실, 작은 자동차에게 러그는 풀밭입니다.', loading: '거실로 들어가는 중', go: '거실로', guide: '별사탕을 모아 트리 아래 기차역까지 달려가세요',
        done: '트리에 불이 켜지고 기차가 출발합니다', some: n => `별사탕 ${n}개, 전구 열두 줄 중 ${n}줄이 켜졌습니다`, all: '별사탕을 모두 모아 트리가 환해졌습니다',
      },
    },
    keys: [['W A S D', '운전'], ['Space', '태엽 힘껏'], ['← ↑ → ↓', '둘러보기'], ['C', '자동 주행'], ['P', '사진']], touch: '왼쪽을 밀어 방향을 잡고, 오른쪽 페달로 달리세요',
    auto: '자동 주행', manual: '직접 운전', sound: '소리 켜기', mute: '소리 끄기', photo: '사진 저장', saved: '사진을 저장했습니다', language: '언어', help: '조작 안내',
    gas: '달리기', back: '뒤로', boost: '태엽 힘껏', steer: '방향',
    stars: n => `별사탕 12개 중 ${n}개`, resume: '계속하기', again: '처음부터',
    lift: '자동 주행 중 · 운전 키를 누르면 바로 넘겨받습니다', liftTouch: '자동 주행 중 · 페달을 밟으면 바로 넘겨받습니다', view: '계속 둘러보기',
  },
  en: {
    title: 'Small Hours', start: 'Wind it up', failed: 'The scene could not start. Please open it in a browser with WebGL 2.', choose: 'Choose a room',
    rooms: {
      kitchen: {
        room: 'Kitchen', name: 'A drive across the kitchen', line: 'The house is asleep. On the kitchen counter, a wind-up car sets off.', loading: 'Turning on the lamp', go: 'To the kitchen', guide: 'Gather sugar stars on the way to the music box by the window',
        done: 'The music box begins to play', some: n => `${n} sugar ${n === 1 ? 'star' : 'stars'}: ${n} of twelve bars ${n === 1 ? 'is' : 'are'} back`, all: 'Every sugar star found. The tune is whole again',
      },
      living: {
        room: 'Living room', name: 'A drive across the living room', line: 'Only embers are left of the fire. To a car this small, the rug is a meadow.', loading: 'Going through to the living room', go: 'To the living room', guide: 'Gather sugar stars on the way to the station under the tree',
        done: 'The tree lights up and the train departs', some: n => `${n} sugar ${n === 1 ? 'star' : 'stars'}: ${n} of twelve strings ${n === 1 ? 'is' : 'are'} lit`, all: 'Every sugar star found. The whole tree is alight',
      },
    },
    keys: [['W A S D', 'Drive'], ['Space', 'Full spring'], ['← ↑ → ↓', 'Look around'], ['C', 'Drives itself'], ['P', 'Photo']], touch: 'Slide on the left to steer, press the pedals on the right',
    auto: 'Drive itself', manual: 'Take over', sound: 'Sound on', mute: 'Sound off', photo: 'Save a photo', saved: 'Photo saved', language: 'Language', help: 'Controls',
    gas: 'Go', back: 'Back', boost: 'Full spring', steer: 'Steer',
    stars: n => `${n} of 12 sugar stars`, resume: 'Go on', again: 'Start over',
    lift: 'Driving itself · press a driving key to take over', liftTouch: 'Driving itself · press a pedal to take over', view: 'Keep looking around',
  },
  ja: {
    title: '小さな夜ふけ', start: 'ぜんまいを巻く', failed: 'シーンを開始できませんでした。WebGL 2 対応のブラウザで開き直してください。', choose: '部屋をえらぶ',
    rooms: {
      kitchen: {
        room: '台所', name: 'Small Hours', line: 'みんなが眠った台所で、ぜんまいの車が走りだします。', loading: '台所の明かりをつけています', go: '台所へ', guide: '星を集めながら、窓辺のオルゴールをめざしましょう',
        done: 'オルゴールが鳴りはじめます', some: n => `星が${n}個。12小節のうち${n}小節が戻りました`, all: '星がすべてそろい、曲が完成しました',
      },
      living: {
        room: '居間', name: 'Small Hours', line: '残り火だけの居間。小さな車にとって、ラグは草原です。', loading: '居間へ入っています', go: '居間へ', guide: '星を集めながら、ツリーの下の駅をめざしましょう',
        done: 'ツリーに明かりがともり、汽車が走りだします', some: n => `星が${n}個。12本のうち${n}本の電飾がともりました`, all: '星がすべてそろい、ツリーが明るくなりました',
      },
    },
    keys: [['W A S D', '運転'], ['Space', 'ぜんまい全開'], ['← ↑ → ↓', '見まわす'], ['C', '自動運転'], ['P', '写真']], touch: '左側をすべらせて曲がり、右側のペダルで走ります',
    auto: '自動運転', manual: '自分で運転', sound: '音を出す', mute: '音を消す', photo: '写真を保存', saved: '写真を保存しました', language: '言語', help: '操作方法',
    gas: '走る', back: 'バック', boost: 'ぜんまい全開', steer: 'ハンドル',
    stars: n => `金平糖の星 12個中${n}個`, resume: 'つづける', again: '最初から',
    lift: '自動運転中 · 運転キーを押すとすぐ交代できます', liftTouch: '自動運転中 · ペダルを踏むとすぐ交代できます', view: 'もう少し見まわす',
  },
};
export function preferred(): Language {
  const pick = (v: string | null | undefined): Language | undefined => { const s = v?.slice(0, 2); return s === 'ko' || s === 'ja' || s === 'en' ? s : undefined; };
  let saved: string | null = null;
  try { saved = localStorage.getItem('ww-language'); } catch { /* A private window may refuse. */ }
  return pick(new URLSearchParams(location.search).get('lang')) ?? pick(saved) ?? pick(navigator.language) ?? 'en';
}
