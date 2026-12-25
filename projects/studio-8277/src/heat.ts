// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './heat.css';
import { Group } from 'three';
import data from './heat-data.json';
import { heatMap, type Fan } from './heat-map';
import { ramp } from './heat-scale';
import { previewFans } from './fan';

const find = (id: string) => data.cases.find((item) => item.id === id)!;
const baseline = find('base').summary;
const main = ['base', 'window', 'pair', 'triple'];
const roomCases = ['base', 'officeLow', 'officeHigh', 'officeStand'];
const roomOptions: Record<string, string> = {
  officeOff: '벽걸이 끔',
  pair: '촬영장 창 + 기둥',
  split: '촬영장 창 + 미팅',
  triple: '촬영장 창 + 기둥 + 미팅',
  officeMix: '창 + 기둥 + 사무실 창가',
  officePairStand: '창 + 기둥 + 사무실 선풍기',
};
const studioBest = data.cases
  .filter((item) => !item.id.startsWith('office'))
  .reduce((a, b) => (a.summary.all > b.summary.all ? a : b));
const officeBest = data.cases.reduce((a, b) => (a.summary.office > b.summary.office ? a : b));

const diff = (value: number, base: number) =>
  Math.abs(value - base) < 0.05 ? '0.0°' : (value > base ? '+' : '') + (value - base).toFixed(1) + '°';
const places: Record<string, string> = {
  office: '창에서 35cm 안쪽, 창 중앙에서 커피대 쪽 50cm',
  seat: '커튼에서 1.05m 안쪽, 창 중앙선에서 커피대 쪽 55cm',
  window: '긴 창에서 90cm 안쪽, 호리존 바닥 끝에서 배경지 쪽 45cm',
  post: '둘째 기둥 중심에서 배경지 쪽 60cm, 긴 창 쪽 55cm',
  lounge: '옆 창에서 70cm 안쪽, 메이크업 공간 경계에서 소파 쪽 75cm',
  back: '미팅 커튼에서 긴 창 쪽 65cm, 둘째 기둥보다 호리존 쪽 30cm',
  side: '호리존 쪽 벽에서 60cm, 라운지 가벽에서 창 쪽 1.1m',
  mid: '긴 창에서 95cm 안쪽, 호리존 쪽 벽에서 7.4m',
  rolls: '배경지 벽에서 65cm, 긴 창에서 1m 안쪽',
};
function setupLine(fan: Fan, index: number) {
  const { height, tilt, name, aim } = fan;
  return `<div class="placement"><b>${index + 1}</b><div><strong>${fan.site === 'seat' ? '검정 의자와 입구 사이' : name}</strong><span>${places[fan.site]}</span></div>
 <div class="spec"><strong>${Math.round(height * 100)}cm · ${tilt}°</strong><span>${aim}</span></div></div>`;
}
const alternatives: Record<string, string>[] = [
  { base: '히터만', down: '히터 하향 65°', seal: '틈새 보완', blinds: '창 단열', winter: '틈새 + 창 단열' },
  {
    window: '가운데 창',
    post: '기둥',
    lounge: '라운지',
    mid: '창 오른쪽',
    side: '가벽',
    back: '미팅',
    rolls: '배경지',
    window60: '창 60°',
    low60: '창 32cm · 60°',
    high60: '창 110cm · 60°',
    high: '창 110cm',
    stand: '창 선풍기',
    post60: '기둥 60°',
  },
  {
    pair: '창 + 기둥',
    split: '창 + 미팅',
    corner: '기둥 + 라운지',
    midPair: '창 오른쪽 + 기둥',
    both: '창 60° + 라운지',
    two: '창 60° + 기둥',
    cross: '두 대 60°',
    winterSplit: '창 + 미팅 + 단열·틈새',
    winterPair: '창 + 기둥 + 단열·틈새',
    winterTwo: '창 60° + 기둥 + 단열·틈새',
  },
  {
    allUp: '창 + 기둥 + 라운지',
    three: '창 60° + 기둥 + 라운지',
    triple: '창 + 기둥 + 미팅',
    winterUp: '라운지 포함 + 단열·틈새',
    winterTriple: '미팅 포함 + 단열·틈새',
    winterThree: '창 60° 포함 + 단열·틈새',
  },
];
const names: Record<string, string> = Object.assign({}, ...alternatives, roomOptions, {
  officeLow: '사무실 창가 25㎝',
  officeHigh: '사무실 창가 70㎝',
  officeStand: '사무실 선풍기',
});
const methods: Record<string, string> = {
  base: '촬영장 천장형 2대와 사무실 벽걸이 1대를 켜고 커튼을 열었습니다.',
  officeOff: '사무실 벽걸이를 끄고 촬영장 천장형 두 대만 켰습니다.',
  down: '천장형 두 대의 바람을 수평 아래 40°에서 65°로 더 내렸습니다.',
  seal: '창틀과 문틈으로 들어오는 외풍을 절반으로 줄였다고 가정했습니다.',
  blinds: '단열 커튼 등으로 창의 열저항을 높였다고 가정했습니다.',
  winter: '창 단열과 창틀·문틈 외풍 보완을 함께 적용했습니다.',
};
export function heating(
  root: HTMLElement,
  view: (focus: 'studio' | 'window' | 'seat') => void,
  live: (id: string, name: string, office: boolean) => void,
) {
  const preview = new Group();
  let room = new URLSearchParams(location.search).get('heat') === 'office';
  let selected = room ? 'officeStand' : main[2],
    layer = 1;
  const q = (query: string) => root.querySelector<HTMLElement>(query)!;
  root.innerHTML = `<div class="heat-grid">
 <div class="heat-figure">
 <div class="layers" role="group" aria-label="온도 지도 높이">${['발목 15cm', '몸통 1.0m', '천장 2.8m'].map((name, i) => '<button data-layer="' + i + '">' + name + '</button>').join('')}</div>
 <div class="field"></div>
 <div class="key"><span>10°</span><i style="background:linear-gradient(90deg,${ramp})"><span>15°</span><span>20°</span><span>25°</span></i><span>30°C+</span></div>
 <div class="symbols"><span>▣　천장 히터</span><span>●　서큘레이터</span><span>◌　수직 송풍</span></div>
 </div>
 <div class="heat-side">
 <div class="layers regions" role="group" aria-label="결과를 볼 공간"><button id="studio-zone">촬영장</button><button id="office-zone">AIB 사무실</button></div>
 <h1>서큘레이터 배치</h1>
 <div class="counts" role="group" aria-label="팬 배치"></div>
 <div class="decision" aria-live="polite"></div>
 <button class="live">실시간 대류 보기</button>
 <div class="utility"><button class="view">팬 위치 보기　↗</button><button class="best">기본 추천으로</button></div>
 <button class="warmest" data-case="${studioBest.id}"></button>
 <div class="different" hidden>입력한 치수와 달라 기본 도면의 난방 결과만 표시합니다.</div>
 <details class="other"><summary>다른 위치와 난방 방법 비교</summary><div class="choices"></div></details>
 <details><summary>계산 조건과 한계</summary>
 <p>LG 휘센 4방향 천장형 2대를 가정했습니다. 한 대당 5.9kW, 풍량 16㎥/분, 수평 아래 40°입니다. 실제 모델과 출력은 확인되지 않았습니다.</p>
 <p>사무실은 커튼을 열어 촬영장과 공기가 오가게 했습니다. 벽걸이는 2.5kW, 하향 45°, 내부 장비와 조명은 280W로 가정했습니다. ‘벽걸이 끔’에서만 사무실 난방기를 껐습니다.</p>
 <p>실외 3°C, 시작 14°C, 천장 3.2m 기준입니다. 약 30cm 격자로 10분간 계산한 마지막 3분의 평균입니다. 생활 높이는 선택한 공간의 바닥 위 0.1~1.8m입니다.</p>
 <p>서큘레이터는 지름 25cm에 토출 4m/s, 선풍기는 35cm에 2.5m/s로 가정했습니다. 높이는 바닥에서 팬 중심까지, 각도는 수평에서 위로 잽니다. 3D 화살표는 토출 방향입니다.</p>
 <p>기본 도면에서 40개 조합을 미리 계산한 결과로, 치수를 바꿔도 다시 계산되지 않습니다. 창 단열·외풍·히터 세기에 따라 순위가 바뀔 수 있습니다. 소수점 차이보다 변화 방향을 보세요. 실제 실온이나 전기료 절감률을 뜻하지 않습니다.</p>
 <p>‘실시간 대류 보기’는 고른 배치를 같은 방정식으로 이 기기에서 처음부터 풉니다. 화면의 온도는 그 순간의 값이라 위의 3분 평균과 조금 다릅니다. 휴대폰과 태블릿은 약 36cm 격자를 씁니다.</p>
 </details>
 <div class="assumptions">10분 예열 · 실외 3°C · 천장 3.2m · 기본 도면 추정치</div>
 </div></div>`;
  function switchZone() {
    q('#office-zone').setAttribute('aria-pressed', String(room));
    q('#studio-zone').setAttribute('aria-pressed', String(!room));
    q('h1').textContent = room ? '사무실 난방' : '서큘레이터 배치';
    q('.counts').innerHTML = (room ? roomCases : main)
      .map((id, i) => {
        const label = (room ? ['히터만', '창가 25㎝', '창가 70㎝', '선풍기'] : ['히터만', '1대', '2대', '3대'])[i];
        return `<button data-case="${id}">${label}<small></small></button>`;
      })
      .join('');
    q('.other summary').textContent = room ? '벽걸이 끄기와 촬영장 팬 조합 비교' : '다른 위치와 난방 방법 비교';
    q('.other').removeAttribute('open');
  }
  switchZone();
  const inOffice = (fans: Fan[]) => room && fans.every((f) => f.site === 'office' || f.site === 'seat');
  function draw() {
    const item = find(selected);
    const { fans, summary: a } = item;
    const n = fans.length;
    const focus = inOffice(fans);
    const metric = room ? 'office' : 'all';
    const compare = (id: string) => diff(find(id).summary[metric], baseline[metric]);
    const stand = fans.filter((f) => f.type === 'stand').length;
    const devices = [n > stand ? `25cm 서큘레이터 ${n - stand}대` : '', stand ? `35cm 선풍기 ${stand}대` : '']
      .filter(Boolean)
      .join(' + ');
    const warmest = room ? officeBest : studioBest;
    const recommended = room ? 'officeStand' : main[2];
    const zones = room
      ? ([
          ['발목', 'officeFeet'],
          ['몸통', 'officeHead'],
          ['촬영장', 'all'],
        ] as const)
      : ([
          ['촬영', 'shot'],
          ['작업', 'bench'],
          ['라운지', 'lounge'],
        ] as const);
    q('.field').innerHTML = heatMap(item, layer, focus);
    q('.symbols span:first-child').textContent = focus
      ? selected === 'officeOff'
        ? '벽걸이 꺼짐'
        : '▰　벽걸이'
      : '▣　천장형 · 벽걸이';
    q('.symbols span:nth-child(2)').hidden = q('.symbols span:last-child').hidden = !n;
    q('.symbols span:nth-child(2)').textContent = stand ? (stand === n ? '●　선풍기' : '●　팬') : '●　서큘레이터';
    q('.symbols span:last-child').textContent = fans.some((f) => f.tilt !== 90) ? '↗　경사 송풍' : '◌　수직 송풍';
    q('.decision').innerHTML = `
   <div class="result"><div><strong>${compare(selected)}C</strong><span>${room ? '사무실' : '생활 높이'} 평균 · 히터만 쓸 때와 비교</span></div>
   <div class="zones">${zones.map(([label, k]) => '<div>' + label + ' <b>' + diff(a[k], baseline[k]) + '</b></div>').join('')}</div></div>
   <div class="advice">${n === 0 ? (selected === 'officeOff' ? '천장형 2대' : '천장형 2대 + 벽걸이 1대') : (selected === recommended ? (room ? '<em>한 대 추천</em> ' : '<em>추천</em> ') : selected === warmest.id ? '<em>가장 따뜻함</em> ' : '') + devices}</div>
   ${room && focus && n ? '<p>커튼을 열고 벽걸이를 켠 조건입니다. 창가 서큘레이터 두 높이와 입구 쪽 선풍기를 한 대씩 비교했습니다.</p>' : ''}
   ${n && selected.startsWith('winter') ? '<p>창에 단열 커튼을 달고 창틀·문틈 외풍을 절반으로 줄인 조건입니다.</p>' : ''}
   ${n ? fans.map(setupLine).join('') : '<p>' + methods[selected] + '</p>'}
   ${n ? '<div class="tip">팬 중심 높이 · 수평 기준 각도' + (fans.every((f) => f.tilt === 90) ? ' · 좌우 회전 끄고 천장으로 곧게' : '') + '</div>' : ''}`;
    q('.choices').innerHTML = Object.entries(room ? roomOptions : alternatives[n])
      .map(([id, label]) => `<button data-case="${id}">${label} <b>${compare(id)}</b></button>`)
      .join('');
    q('.best').hidden = selected === recommended;
    q('.warmest').hidden = selected === warmest.id;
    q('.warmest').dataset.case = warmest.id;
    q('.warmest').textContent =
      (room ? '사무실 평균이 가장 높은 조합' : '가장 따뜻한 조합') + '　' + compare(warmest.id) + 'C →';
    q('.counts')
      .querySelectorAll('button')
      .forEach((button, i) => {
        const current = room ? find(roomCases[i]) : n === i ? item : find(main[i]);
        button.querySelector('small')!.textContent = current.id === 'base' ? '기준' : compare(current.id);
      });
    q('.view').hidden = !n || !q('.different').hidden;
    q('.live').hidden = !q('.different').hidden;
    root
      .querySelectorAll<HTMLElement>('[data-case]')
      .forEach((el) =>
        el.setAttribute(
          'aria-pressed',
          String(!room && el.closest('.counts') ? el.dataset.case === main[n] : el.dataset.case === selected),
        ),
      );
    root
      .querySelectorAll<HTMLElement>('[data-layer]')
      .forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.layer) === layer)));
  }
  root.onclick = (e) => {
    const target = (e.target as Element).closest('button');
    if (!target) return;
    if (target.matches('.view')) {
      const { fans } = find(selected);
      previewFans(preview, fans);
      view(room && fans.length === 1 ? (fans[0].site === 'office' ? 'window' : 'seat') : 'studio');
      return;
    }
    if (target.matches('.live')) {
      const { fans } = find(selected);
      previewFans(preview, fans, false);
      live(selected, names[selected], inOffice(fans));
      return;
    }
    if (target.dataset.layer) layer = Number(target.dataset.layer);
    else {
      if (target.closest('.regions')) {
        const next = target.id === 'office-zone';
        if (room === next) return;
        room = next;
        switchZone();
      }
      selected = target.dataset.case ?? (room ? 'officeStand' : main[2]);
      previewFans(preview, []);
    }
    const alternative = target.closest('.choices');
    draw();
    if (alternative) q('.choices [aria-pressed="true"]').focus({ preventScroll: true });
  };
  return {
    preview,
    open(changed: boolean) {
      q('.different').hidden = !changed;
      draw();
      // A previous 3D preview can leave the region switch behind the mobile toolbar.
      root.scrollTop = 0;
    },
  };
}
