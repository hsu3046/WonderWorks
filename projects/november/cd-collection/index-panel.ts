// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { albums, findAlbums, numberOf } from './catalog';
import { colors } from './artwork';

export function setupIndex(current: () => number, select: (index: number) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#catalog')!;
  const search = dialog.querySelector('input')!;
  const list = dialog.querySelector<HTMLElement>('.results')!;
  const filters = dialog.querySelector<HTMLElement>('.filters')!;
  const count = dialog.querySelector('output')!;
  let filter = '';

  function update() {
    const ids = findAlbums(search.value, filter);
    count.textContent = ids.length + (ids.length === 1 ? ' album' : ' albums');
    list.replaceChildren();
    if (!ids.length) list.textContent = 'No matches. Try another artist, album or year.';
    for (const i of ids) {
      const album = albums[i]!;
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('aria-current', String(current() === i));
      const [paper, type, ink] = colors[album.palette];
      row.style.setProperty(
        '--disc',
        `radial-gradient(circle, #131313 12%, ${type} 13% 16%, ${ink} 17% 49%, ${paper} 50%)`,
      );
      const number = document.createElement('small'),
        details = document.createElement('span');
      const title = document.createElement('strong'),
        year = document.createElement('time');
      number.textContent = numberOf(i);
      title.textContent = album.title;
      details.append(title, album.artist);
      year.textContent = String(album.year);
      row.append(number, details, year);
      row.onclick = () => {
        dialog.close();
        select(i);
      };
      list.append(row);
    }
    list.scrollTop = 0;
  }
  for (const value of ['', '1950', '1960', '1970', '1980', '1990', 'KR']) {
    const button = document.createElement('button');
    button.textContent = !value ? 'All' : value === 'KR' ? 'Korea' : value.slice(2) + 's';
    button.setAttribute('aria-pressed', String(filter === value));
    button.onclick = () => {
      filter = value;
      for (const b of filters.children) b.setAttribute('aria-pressed', String(button === b));
      update();
    };
    filters.append(button);
  }
  search.oninput = update;
  document.querySelector<HTMLButtonElement>('#browse')!.onclick = () => {
    update();
    dialog.showModal();
    list.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
    search.focus();
  };
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
}
