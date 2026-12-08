(() => {
  const toggle = document.querySelector('[data-type-toggle]')
  const canvas = document.querySelector('.canvas')
  const cursor = document.querySelector('#close-pen')
  const studioMobile = matchMedia('(max-width: 44rem), (pointer: coarse) and (max-height: 500px) and (orientation: landscape)')
  const roots = canvas ? [canvas] : [...document.querySelectorAll('body > :is(header, main, footer)')]
  if (!toggle || !window.HTMLDialogElement?.prototype.showModal) return

  const dialog = document.createElement('dialog')
  dialog.className = 'type-editor'
  dialog.setAttribute('aria-label', 'Edit page text')
  dialog.innerHTML = `
    <form>
      <label for="type-copy">Edit text</label>
      <textarea id="type-copy" rows="3" maxlength="500" required></textarea>
      <div class="type-editor-actions">
        <button type="button">Cancel</button>
        <button type="submit">Apply</button>
      </div>
    </form>`
  document.body.append(dialog)

  const field = dialog.querySelector('textarea')
  let targets = []
  let selection

  function editableText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement
        if (!node.data.trim() || parent.closest('svg, script, [hidden], .visually-hidden')) {
          return NodeFilter.FILTER_REJECT
        }
        return NodeFilter.FILTER_ACCEPT
      },
    })
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    return nodes.map(node => {
      const [, before, value, after] = node.data.match(/^(\s*)(\S(?:[\s\S]*\S)?)(\s*)$/)
      const span = document.createElement('span')
      span.dataset.typeTarget = ''
      span.tabIndex = 0
      span.textContent = value
      node.replaceWith(before, span, after)
      return span
    })
  }

  function setEditing(enabled) {
    toggle.setAttribute('aria-pressed', String(enabled))
    cursor?.setAttribute('aria-pressed', String(!enabled))
    document.body.classList.toggle('type-editing', enabled)
    if (enabled) {
      targets = roots.flatMap(editableText)
    } else {
      for (const target of targets) target.replaceWith(target.textContent)
      targets = []
    }
  }

  function choose(event, target) {
    event.preventDefault()
    event.stopPropagation()
    selection = target
    field.maxLength = Math.max(500, target.textContent.length)
    field.value = target.textContent
    dialog.showModal()
    field.select()
  }

  toggle.hidden = false
  if (!canvas) studioMobile.addEventListener?.('change', event => {
    if (!event.matches && targets.length) setEditing(false)
  })
  toggle.addEventListener('click', () => setEditing(toggle.getAttribute('aria-pressed') === 'false'))
  cursor?.addEventListener('click', () => {
    if (targets.length) setEditing(false)
  })
  document.querySelector('#open-pen')?.addEventListener('click', () => {
    if (targets.length) setEditing(false)
  })
  for (const root of roots) {
    root.addEventListener('click', event => {
      if (!targets.length) return
      const target = event.target.closest('[data-type-target]') ??
        event.target.closest('a, button')?.querySelector('[data-type-target]')
      if (target) choose(event, target)
    }, true)
    root.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        const target = event.target.matches('[data-type-target]') ? event.target : null
        if (target) choose(event, target)
      }
    })
  }
  dialog.querySelector('button').addEventListener('click', () => dialog.close())
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    const value = field.value.trim()
    if (!value) return
    selection.textContent = value.replace(/\s+/g, ' ')
    selection.closest('.heading-with-art')?.classList.add('heading-edited')
    document.dispatchEvent(new Event('farq:type-edit'))
    dialog.close()
  })
  dialog.addEventListener('close', () => selection?.focus({ preventScroll: true }))
})()
