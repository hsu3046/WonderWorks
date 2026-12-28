let current
export function dismissMenu() {
  current?.close()
}

export function menu(button, name, choices = [], value = '', placeholder = '') {
  const list = document.createElement('div')
  list.id = button.id + '-options'
  list.className = 'menu'
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', name)
  list.hidden = true
  if (list.showPopover) list.popover = 'manual'
  button.after(list)
  button.type = 'button'
  button.classList.add('choice')
  button.setAttribute('role', 'combobox')
  button.setAttribute('aria-controls', list.id)
  button.setAttribute('aria-label', name)
  button.setAttribute('aria-haspopup', 'listbox')
  button.setAttribute('aria-expanded', 'false')
  const caption = button.appendChild(document.createElement('span'))
  const meta = button.appendChild(document.createElement('small'))
  const caret = button.appendChild(document.createElement('i'))
  caret.setAttribute('aria-hidden', 'true')
  let active = -1,
    selected = -1,
    text = '',
    last = 0,
    listeners
  function display(index) {
    selected = index
    const pick = choices[index]
    button.value = pick?.[0] ?? ''
    caption.textContent = pick?.[1] ?? placeholder
    meta.textContent = button.id === 'category' ? '' : (pick?.[2] ?? '')
    Array.from(list.children).forEach((row, i) => row.setAttribute('aria-selected', String(i === index)))
  }
  function options(rows, initial = '') {
    close()
    choices = rows
    list.replaceChildren()
    for (const [i, [, label, detail]] of choices.entries()) {
      const row = list.appendChild(document.createElement('div'))
      row.id = list.id + '-' + i
      row.setAttribute('role', 'option')
      const item = row.appendChild(document.createElement('span'))
      item.textContent = label
      if (detail) row.appendChild(document.createElement('small')).textContent = detail
      row.onclick = () => commit(i)
    }
    display(rows.findIndex(([v]) => v === initial))
  }
  function highlight(index) {
    if (active >= 0) list.children[active]?.classList.remove('highlight')
    active = Math.max(0, Math.min(choices.length - 1, index))
    const row = list.children[active]
    row.classList.add('highlight')
    button.setAttribute('aria-activedescendant', row.id)
    const top = row.offsetTop - 5,
      bottom = row.offsetTop + row.offsetHeight + 5
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
  }
  function position() {
    const r = button.getBoundingClientRect()
    const viewport = window.visualViewport
    const x = viewport?.offsetLeft || 0,
      y = viewport?.offsetTop || 0
    const width = viewport?.width || document.documentElement.clientWidth
    const height = viewport?.height || window.innerHeight
    if (!r.width || r.bottom < y || r.top > y + height) {
      close()
      return
    }
    const above = r.top - y - 15,
      below = y + height - r.bottom - 15
    const w = Math.min(width - 20, Math.max(r.width, button.id === 'events' ? 286 : 216))
    list.style.width = w + 'px'
    const need = Math.min(424, list.scrollHeight + 2)
    const up = below < need && above > below
    list.style.left = Math.max(x + 10, Math.min(r.left, x + width - w - 10)) + 'px'
    list.style.maxHeight = Math.min(424, Math.max(60, up ? above : below)) + 'px'
    list.style.top = (up ? r.top - list.offsetHeight - 5 : r.bottom + 5) + 'px'
  }
  function close() {
    if (list.hidden) return
    listeners.abort()
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-activedescendant')
    if (list.hidePopover && list.matches(':popover-open')) list.hidePopover()
    list.hidden = true
    list.children[active]?.classList.remove('highlight')
    current = null
    text = ''
    active = -1
  }
  function commit(i) {
    if (i < 0) return close()
    display(i)
    close()
    button.focus({ preventScroll: true })
    button.dispatchEvent(new Event('change', { bubbles: true }))
  }
  function open() {
    if (!list.hidden || !choices.length || button.disabled) return
    dismissMenu()
    current = { close }
    listeners = new AbortController()
    const signal = listeners.signal
    button.focus({ preventScroll: true })
    list.hidden = false
    list.showPopover?.()
    button.setAttribute('aria-expanded', 'true')
    position()
    highlight(Math.max(0, selected))
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!button.contains(e.target) && !list.contains(e.target)) close()
      },
      { capture: true, signal }
    )
    window.addEventListener('resize', position, { signal })
    window.addEventListener(
      'scroll',
      (e) => {
        if (e.target !== list) position()
      },
      { signal, capture: true }
    )
    window.visualViewport?.addEventListener('resize', position, { signal })
    window.visualViewport?.addEventListener('scroll', position, { signal })
    button.closest('dialog')?.addEventListener('close', close, { signal })
  }
  list.addEventListener('mousedown', (e) => e.preventDefault())
  button.addEventListener('click', () => (list.hidden ? open() : close()))
  button.addEventListener('blur', () => {
    if (!list.hidden) close()
  })
  button.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.isComposing) return
    const k = e.key,
      visible = !list.hidden
    if (k === 'Tab') {
      if (visible) commit(active)
      return
    }
    if (k === 'Escape' && !visible) return
    if (k === 'Enter' || k === ' ') {
      if (!e.repeat) visible ? commit(active) : open()
    } else if (k === 'Escape') close()
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      if (!visible) open()
      else if (e.altKey && k === 'ArrowUp') commit(active)
      else highlight(active + (k === 'ArrowDown' ? 1 : -1))
    } else if (k === 'Home' || k === 'End') {
      open()
      highlight(k === 'Home' ? 0 : choices.length - 1)
    } else if (k === 'PageDown' || k === 'PageUp') {
      open()
      highlight(active + (k === 'PageDown' ? 6 : -6))
    } else if (k.length === 1 && !e.altKey) {
      open()
      const now = performance.now(),
        letter = k.toLowerCase()
      text = now - last < 720 && text !== letter ? text + letter : letter
      last = now
      for (let n = 0; n < choices.length; n++) {
        const i = (active + (text.length === 1 ? 1 : 0) + n) % choices.length
        if (choices[i][1].toLowerCase().startsWith(text)) {
          highlight(i)
          break
        }
      }
    } else return
    e.stopPropagation()
    e.preventDefault()
  })
  options(choices, value)
  return {
    options,
    close,
    sync(index) {
      if (list.hidden && index !== selected) display(index)
    }
  }
}
