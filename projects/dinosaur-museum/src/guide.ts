// SPDX-License-Identifier: GPL-3.0-only
import { compact, names, type Profile } from './preferences';
import { galleryMap } from './map';
import type { Visitor } from './walk';
import { file } from './files';
import { specimens, number, size } from './specimens';

export const el = (id: string) => document.getElementById(id)!;
const icon = (name: string) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';

export function label(id: string, svg: string, text: string) {
  const button = el(id);
  button.title = text;
  button.setAttribute('aria-label', text);
  button.innerHTML = icon(svg);
}

export function guide(
  onEntrance: () => void,
  stopWalking: () => void,
  resume: () => void,
  visitor: Visitor,
  canRead: () => boolean,
  graphics: { profile: () => Profile; current: () => boolean; apply: (profile: Profile) => Promise<void> },
  shake: { enabled: () => boolean; toggle: () => boolean },
) {
  const modal = el('exhibition') as HTMLDialogElement,
    frame = document.querySelector<HTMLDialogElement>('#ww-guide'),
    sheet = el('sheet');
  el('catalog').querySelector('small')!.textContent = String(specimens.length);
  const reconstruction =
    '서로 다른 시대와 지역의 동물을 한자리에 모았습니다. 피부색과 무늬, 행동과 소리는 상상으로 복원했습니다.';
  function show(content: string) {
    if (!modal.open) stopWalking();
    sheet.innerHTML = content;
    modal.classList.toggle('exhibit', !!sheet.querySelector('.specimen'));
    modal.classList.toggle('atlas', !!sheet.querySelector('.floorplan'));
    modal.classList.toggle('instructions', !!sheet.querySelector('#graphics'));
    // Reading starts at the new heading. The close button stays in the tab order.
    const heading = el('heading');
    heading.tabIndex = -1;
    heading.autofocus = true;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    heading.focus({ preventScroll: true });
  }
  function read(i: number) {
    if (!canRead()) return;
    const s = specimens[i],
      flying = s.id === 'pteranodon';
    const url = flying
      ? 'https://www.amnh.org/explore/ology/ology-cards/358-pteranodon-longiceps'
      : 'https://www.nhm.ac.uk/discover/dino-directory/' + s.latin.split(' ')[0].toLowerCase() + '.html';
    const more =
      s.id === 'pachy'
        ? '<a href="https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0068620" target="_blank" rel="noopener">두개골 연구 ↗</a>'
        : s.id === 'brachio'
          ? '<a href="https://learnenglishkids.britishcouncil.org/sites/kids/files/attachment/flashcards-dinosaur-factsheets-v2.pdf" target="_blank" rel="noopener">크기 자료 ↗</a>'
          : s.id === 'diplo'
            ? '<a href="https://www.nps.gov/places/diplodocus-longus.htm" target="_blank" rel="noopener">크기 자료 ↗</a>'
            : s.id === 'compy'
              ? '<a href="https://www.mnhn.fr/fr/compsognathus" target="_blank" rel="noopener">캉쥐에 화석 ↗</a>'
              : s.id === 'raptor'
                ? '<a href="https://www.amnh.org/explore/news-blogs/velociraptor-feather-evidence" target="_blank" rel="noopener">깃털 화석 연구 ↗</a>'
                : '';
    show(`
      <article class="specimen">
        <div class="showcase">
          <div class="serial">${icon('ammonite')} FOSSIL VALLEY <span>№ ${number(i)}</span></div>
          <h2 id="heading">${s.name}</h2>
          <div class="latin" lang="la">${s.latin}</div>
          <figure>
            <img alt="${s.name} 골격 복원 모형" src="${file('plates/' + s.id + '.webp')}">
            <figcaption>${size(s)}</figcaption>
          </figure>
          <div class="caption"><span>골격 복원 모형</span><span>${s.group} · ${s.period}</span></div>
        </div>
        <div class="record">
          <div class="prose">
            <div class="tagline">전시 해설 <i></i> ${number(i)} / ${specimens.length}</div>
            <h3>${s.heading}</h3>
            <p>${s.story}</p><p>${s.evidence}</p>
          </div>
          <dl>
            <div><dt>생존 시기</dt><dd>${s.age}</dd></div>
            <div><dt>화석 발견지</dt><dd>${s.region}</dd></div>
            <div><dt>먹이</dt><dd>${s.diet}</dd></div>
          </dl>
          <div class="sources"><a href="${url}" target="_blank" rel="noopener noreferrer">자료 출처 · ${flying ? '미국 자연사박물관' : '런던 자연사박물관'} ↗</a>${more}</div>
        </div>
        <div class="actions">
          <button id="all" class="prev">${icon('book')}전시 도감</button>
          <button id="previous" aria-label="이전 해설">${icon('left')}</button>
          <button id="next" aria-label="다음 해설">${icon('right')}</button>
        </div>
      </article>`);
    el('all').onclick = list;
    el('previous').onclick = () => read((i + specimens.length - 1) % specimens.length);
    el('next').onclick = () => read((i + 1) % specimens.length);
  }
  function list() {
    if (!canRead()) return;
    show(`
      <span class="eyebrow">FIELD GUIDE</span><h2 id="heading">전시 도감</h2>
      <div class="atlas-tabs">
        <button id="names" aria-pressed="true">목록</button>
        <button id="plan" aria-pressed="false">지도</button>
      </div>
      <div class="spread">
      <div class="map-wrap">${galleryMap(visitor)}
       <div class="legend"><span>현재 위치</span>입구는 지도 아래쪽에 있습니다</div>
      </div>
      <div class="list">${specimens
        .map(
          (s, i) => `
        <button data-index="${i}"><span>${number(i)}</span>
        <img src="${file('models/' + s.id + '.png')}" alt="">${s.name}</button>`,
        )
        .join('')}</div>
      </div>
      <p class="fine">공룡 16종과 익룡 1종의 복원 모형입니다. 크기와 연대는 추정값이며 야간 동작과 소리는 상상으로 연출했습니다.</p>`);
    function toggleMap(map: boolean) {
      sheet.querySelector('.spread')!.classList.toggle('map-mode', map);
      el('names').setAttribute('aria-pressed', String(!map));
      el('plan').setAttribute('aria-pressed', String(map));
    }
    el('names').onclick = () => toggleMap(false);
    el('plan').onclick = () => toggleMap(true);
    sheet.querySelectorAll<HTMLButtonElement>('[data-index]').forEach((button) => {
      const index = Number(button.dataset.index);
      button.onclick = () => read(index);
      const partner = sheet.querySelector<HTMLElement>(
        (button.classList.contains('pin') ? '.list button' : '.pin') + '[data-index="' + index + '"]',
      )!;
      function highlight(active: boolean) {
        partner.classList.toggle('highlight', active);
      }
      button.onmouseenter = button.onfocus = () => highlight(true);
      button.onmouseleave = button.onblur = () => highlight(false);
    });
  }
  function refreshShake() {
    const button = document.querySelector<HTMLButtonElement>('#vibration');
    if (!button) return;
    const enabled = shake.enabled();
    button.setAttribute('aria-checked', String(enabled));
    button.textContent = enabled ? '켜짐' : '꺼짐';
  }
  function settings() {
    const current = graphics.profile();
    const host = frame ?? modal;
    const options = `<form id="graphics">
        <fieldset>
          <legend>화질</legend>
          <small class="active-profile">현재 ${graphics.current() ? names.fast : names.full}</small>
          <div class="presets">${(['auto', 'fast', 'full'] as const)
            .map(
              (key) =>
                `<label><input type="radio" name="profile" value="${key}" ${key === current ? 'checked' : ''}><span>${names[key]}</span></label>`,
            )
            .join('')}</div>
        </fieldset>
        <p id="qualityHint" role="status"></p>
      </form>
      <div class="vibration">
        <label for="vibration">시야 흔들림 <kbd>V</kbd></label>
        <button id="vibration" role="switch" aria-label="시야 흔들림"></button>
      </div>`;
    const controls = `<dl class="keys">${[
        ['걷기', 'W A S D'],
        ['빠른 걸음 전환', 'Shift'],
        ['둘러보기', '드래그 · 방향키'],
        [visitor.outdoor ? '밤으로 이동' : '낮과 밤 전환', 'N'],
        ['타임슬립 전환', 'P'],
        ['화면 캡처', 'C'],
        ['소리 켜기 · 끄기', 'M'],
        ...(canRead() ? [['전시 도감', 'G']] : []),
        [canRead() ? '입구로 돌아가기' : '처음 위치로', 'R'],
        ['창 닫기', 'Esc'],
      ]
        .map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>')
        .join('')}</dl>
      <p class="fine">터치 화면에서는 왼쪽을 밀어 걷고 오른쪽을 끌어 둘러보세요. <span>${canRead() ? '골격이나 명패를 누르면 전시 해설이 열립니다.' : visitor.outdoor ? reconstruction : ''}</span></p>`;
    const actions = `<div class="actions"><button class="prev" id="entrance">${canRead() ? '입구로 이동' : '처음 위치로'}</button><button class="primary" type="submit" form="graphics" id="applyQuality">확인</button></div>`;
    if (frame) {
      el('museum-options').innerHTML = options + actions;
      el('museum-controls').innerHTML = controls;
    } else {
      show(`<span class="eyebrow">FOSSIL VALLEY</span><h2 id="heading">설정</h2>
        ${options}<details class="controls"><summary>조작 안내${icon('right')}</summary>${controls}</details>${actions}`);
    }
    refreshShake();
    el('vibration').onclick = () => shake.toggle();
    const form = el('graphics') as HTMLFormElement;
    const apply = el('applyQuality') as HTMLButtonElement;
    const hint = el('qualityHint');
    const selection = () => new FormData(form).get('profile') as Profile;
    const explain = () => {
      const selected = selection();
      // Resizing the viewport does not swap the active model buffers.
      const automatic = current === 'auto' ? graphics.current() : compact('auto');
      const text = {
        auto: `이 기기에서는 ${automatic ? '경량으로' : '고화질로'} 표시합니다.`,
        fast: '해상도와 그림자 정밀도를 낮춰 움직임을 부드럽게 합니다.',
        full: '피부와 주변 풍경을 더 선명하게 표시합니다.',
      };
      hint.textContent = text[selected];
      apply.textContent = selected === current ? '확인' : '화질 적용';
    };
    form.onchange = explain;
    explain();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (apply.disabled) return;
      const selected = selection();
      const controls = form.querySelector('fieldset')!;
      controls.disabled = apply.disabled = true;
      hint.textContent = '화질을 적용하고 있습니다…';
      try {
        await graphics.apply(selected);
        if (form.isConnected && host.open) host.close();
      } catch {
        hint.textContent = '화질을 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.';
        controls.disabled = apply.disabled = false;
      }
    };
    el('entrance').onclick = () => {
      host.close();
      onEntrance();
    };
  }
  frame?.addEventListener('ww-menu-open', settings);
  modal.onclose = resume;
  modal.onclick = (e) => {
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
    }
  };
  el('close').onclick = () => modal.close();
  el('catalog').onclick = (event) => {
    if (event.detail) document.querySelector('canvas')?.focus({ preventScroll: true });
    list();
  };
  el('settings').onclick = (event) => {
    if (event.detail) document.querySelector('canvas')?.focus({ preventScroll: true });
    if (frame) el('ww-open').click();
    else settings();
  };
  if (!document.fullscreenEnabled) el('full').hidden = true;
  el('full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange', () =>
    document.fullscreenElement ? label('full', 'exit', '전체 화면 종료') : label('full', 'expand', '전체 화면'),
  );
  return {
    settings,
    refreshShake,
    list,
    read,
    get visible() {
      return modal.open || !!frame?.open;
    },
  };
}
