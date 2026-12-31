// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Place} from './place';

export type Language = 'ko' | 'en' | 'ja';
export type RoomName = Place['name'];
export const rooms: readonly RoomName[] = ['kitchen', 'living', 'bath'];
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
  gas: string; back: string; boost: string; steer: string; wind: string; spent: string; spentTouch: string;
  stars: (n: number) => string; resume: string; again: string;
  lift: string; liftTouch: string; view: string;
  /** As on the shared loading picture. */
  wait: string; retry: string; missing: string; advice: string;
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
      bath: {
        room: '욕실', name: 'Small Hours', line: '잠그지 않은 수도꼭지, 욕실은 밤바다가 되었습니다.', loading: '욕실 문을 여는 중', go: '욕실로', guide: '별사탕을 모아 바다 건너 등대까지 달려가세요',
        done: '등대가 불을 밝히고 고동을 울립니다', some: n => `별사탕 ${n}개, 호두 배 열두 척 중 ${n}척에 촛불이 켜졌습니다`, all: '별사탕을 모두 모아 바다가 촛불로 가득합니다',
      },
    },
    keys: [['W A S D', '운전'], ['Space', '태엽 힘껏'], ['E', '태엽 감기'], ['← ↑ → ↓', '둘러보기'], ['C', '자동 주행'], ['P', '사진']], touch: '태엽을 감으면 저절로 달립니다. 왼쪽을 밀어 방향을 잡고, 오른쪽 페달로 속도를 조절하세요',
    auto: '자동 주행', manual: '직접 운전', sound: '소리 켜기', mute: '소리 끄기', photo: '사진 저장', saved: '사진을 저장했습니다', language: '언어', help: '조작 안내',
    gas: '달리기', back: '뒤로', boost: '태엽 힘껏', steer: '방향', wind: '태엽 감기', spent: '태엽이 다 풀렸습니다 · E를 눌러 다시 감으세요', spentTouch: '태엽이 다 풀렸습니다 · 열쇠 버튼을 눌러 다시 감으세요',
    stars: n => `별사탕 12개 중 ${n}개`, resume: '계속하기', again: '처음부터',
    lift: '자동 주행 중 · 운전 키를 누르면 바로 넘겨받습니다', liftTouch: '자동 주행 중 · 페달을 밟으면 바로 넘겨받습니다', view: '계속 둘러보기',
    wait: '처음 열 때는 시간이 조금 더 걸릴 수 있어요.', retry: '다시 시도', missing: '작품을 불러오지 못했습니다.', advice: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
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
      bath: {
        room: 'Bathroom', name: 'A drive across the bathroom', line: 'Somebody left the tap running. The bathroom floor is a sea by night.', loading: 'Opening the bathroom door', go: 'To the bathroom', guide: 'Gather sugar stars on the way across the sea to the lighthouse',
        done: 'The lighthouse wakes and sounds its horn', some: n => `${n} sugar ${n === 1 ? 'star' : 'stars'}: ${n} of twelve walnut boats ${n === 1 ? 'carries' : 'carry'} a light`, all: 'Every sugar star found. The sea is full of candles',
      },
    },
    keys: [['W A S D', 'Drive'], ['Space', 'Full spring'], ['E', 'Wind it up'], ['← ↑ → ↓', 'Look around'], ['C', 'Drives itself'], ['P', 'Photo']], touch: 'Once wound it runs by itself. Slide on the left to steer, and use the pedals on the right to speed up or back away',
    auto: 'Drive itself', manual: 'Take over', sound: 'Sound on', mute: 'Sound off', photo: 'Save a photo', saved: 'Photo saved', language: 'Language', help: 'Controls',
    gas: 'Go', back: 'Back', boost: 'Full spring', steer: 'Steer', wind: 'Wind it up', spent: 'The spring has run down · press E to wind it up again', spentTouch: 'The spring has run down · press the key to wind it up again',
    stars: n => `${n} of 12 sugar stars`, resume: 'Go on', again: 'Start over',
    lift: 'Driving itself · press a driving key to take over', liftTouch: 'Driving itself · press a pedal to take over', view: 'Keep looking around',
    wait: 'The first visit can take a little longer.', retry: 'Try again', missing: 'Could not load this work.', advice: 'Check your connection and try again.',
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
      bath: {
        room: '浴室', name: 'Small Hours', line: '閉め忘れた蛇口。浴室の床は、夜の海になりました。', loading: '浴室のドアを開けています', go: '浴室へ', guide: '星を集めながら、海の向こうの灯台をめざしましょう',
        done: '灯台に明かりがともり、霧笛が鳴ります', some: n => `星が${n}個。くるみの舟12そうのうち${n}そうに火がともりました`, all: '星がすべてそろい、海がろうそくの光で満ちました',
      },
    },
    keys: [['W A S D', '運転'], ['Space', 'ぜんまい全開'], ['E', '巻く'], ['← ↑ → ↓', '見まわす'], ['C', '自動運転'], ['P', '写真']], touch: '巻けばひとりでに走ります。左側をすべらせて曲がり、右側のペダルで加速や後退ができます',
    auto: '自動運転', manual: '自分で運転', sound: '音を出す', mute: '音を消す', photo: '写真を保存', saved: '写真を保存しました', language: '言語', help: '操作方法',
    gas: '走る', back: 'バック', boost: 'ぜんまい全開', steer: 'ハンドル', wind: 'ぜんまいを巻く', spent: 'ぜんまいがほどけました · Eを押して巻き直しましょう', spentTouch: 'ぜんまいがほどけました · 鍵のボタンで巻き直しましょう',
    stars: n => `金平糖の星 12個中${n}個`, resume: 'つづける', again: '最初から',
    lift: '自動運転中 · 運転キーを押すとすぐ交代できます', liftTouch: '自動運転中 · ペダルを踏むとすぐ交代できます', view: 'もう少し見まわす',
    wait: '初回は読み込みに時間がかかることがあります。', retry: '再試行', missing: '作品を読み込めませんでした。', advice: '通信環境を確認して、もう一度お試しください。',
  },
};
export function preferred(): Language {
  const pick = (v: string | null | undefined): Language | undefined => { const s = v?.slice(0, 2); return s === 'ko' || s === 'ja' || s === 'en' ? s : undefined; };
  let saved: string | null = null;
  try { saved = localStorage.getItem('ww-language'); } catch { /* A private window may refuse. */ }
  return pick(new URLSearchParams(location.search).get('lang')) ?? pick(saved) ?? pick(navigator.language) ?? 'en';
}
