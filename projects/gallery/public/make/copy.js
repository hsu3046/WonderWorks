// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const statusLine = document.querySelector('.status');
for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  const prompt = document.getElementById(button.dataset.copy);
  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    button.classList.remove('copied');
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      button.classList.add('copied');
      statusLine.textContent = 'Prompt copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(prompt);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      statusLine.textContent = 'Clipboard unavailable. Copy the selected text manually.';
    }
    timer = setTimeout(() => {
      button.classList.remove('copied');
      statusLine.textContent = '';
    }, 3000);
  });
}
