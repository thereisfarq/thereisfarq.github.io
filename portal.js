(() => {
  const entry = document.querySelector('.portal-entry')
  const source = document.querySelector('.outpost-doorway')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const svgNS = 'http://www.w3.org/2000/svg'
  let transition

  function vector(name, attrs) {
    const item = document.createElementNS(svgNS, name)
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value)
    return item
  }

  function draw(parts, amount) {
    for (const part of parts) {
      const start = part.start
      const end = part.end ?? start
      const blend = key => start[key] + (end[key] - start[key]) * amount
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(blend)
      for (const [key, value] of Object.entries({ x, y, width, height })) part.outline.setAttribute(key, value)
      part.glyph.setAttribute('x', x + width / 2)
      part.glyph.setAttribute('y', y + height / 2)
      part.glyph.setAttribute('font-size', blend('size'))
      const nextLabel = amount >= .57 ? end.text : start.text
      if (part.glyph.textContent !== nextLabel) part.glyph.textContent = nextLabel
    }
  }

  function clear() {
    if (!transition) return
    const { layer, wait, deadline } = transition
    clearTimeout(wait)
    clearTimeout(deadline)
    layer.remove()
    document.body.classList.remove('portal-open')
    transition = undefined
  }

  entry.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.shiftKey || event.ctrlKey || event.altKey || reduced.matches) return
    event.preventDefault()
    if (transition) return

    const layer = document.createElement('div')
    layer.className = 'portal'
    const next = document.createElement('iframe')
    next.title = 'Outpost layout preview'
    next.className = 'portal-page'
    next.tabIndex = -1
    next.setAttribute('aria-hidden', 'true')
    next.src = entry.href
    const plan = vector('svg', { class: 'portal-drawing', 'aria-hidden': 'true' })
    const skip = document.createElement('a')
    skip.href = entry.href
    skip.className = 'portal-skip'
    skip.textContent = 'Skip transition'
    const parts = [...source.querySelectorAll('[data-portal]')].map(element => {
      const { x, y, width, height } = element.getBoundingClientRect()
      const title = element.querySelector('h2')
      const start = {
        name: element.dataset.portal, x, y, width, height,
        size: parseFloat(getComputedStyle(title || element).fontSize),
        text: (title || element).textContent.trim(),
      }
      const outline = vector('rect', { rx: '1', pathLength: '1', fill: 'none', class: 'portal-outline' })
      const glyph = vector('text', {
        'dominant-baseline': 'central', 'text-anchor': 'middle',
        class: 'portal-text' + (title ? ' portal-title' : ''),
      })
      plan.append(outline, glyph)
      return { start, outline, glyph }
    })

    const current = { layer, next, parts, ready: false, started: false }
    transition = current
    const arrive = () => { if (transition === current) location.assign(entry.href) }
    current.animate = () => {
      if (current.started || transition !== current) return
      current.started = true
      const begun = performance.now()
      const step = time => {
        if (transition !== current) return
        const elapsed = time - begun
        const progress = Math.min(1, elapsed / 570)
        draw(parts, progress * progress * (3 - 2 * progress))
        if (elapsed > 450 && current.ready) layer.classList.add('portal-settled')
        if (elapsed < 830) requestAnimationFrame(step)
        else arrive()
      }
      requestAnimationFrame(step)
    }
    next.addEventListener('load', () => next.contentWindow.postMessage('farq:measure-outpost', '*'), { once: true })
    draw(parts, 0)
    layer.append(next, plan, skip)
    document.body.classList.add('portal-open')
    document.body.append(layer)
    skip.focus({preventScroll: true})
    current.wait = setTimeout(current.animate, 450)
    current.deadline = setTimeout(arrive, 1700)
  })

  window.addEventListener('message', event => {
    const current = transition
    if (!current || event.source !== current.next.contentWindow || event.data?.type !== 'farq:outpost-layout' || !Array.isArray(event.data.boxes)) return
    for (const part of current.parts) {
      const end = event.data.boxes.find(box => box.name === part.start.name)
      const numeric = ['x', 'y', 'width', 'height', 'size'].every(key => Number.isFinite(end?.[key]))
      if (numeric && typeof end.text === 'string') part.end = end
    }
    current.ready = true
    clearTimeout(current.wait)
    current.wait = setTimeout(current.animate, 170)
  })
  window.addEventListener('pageshow', clear)
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !transition) return
    clear()
    entry.focus({preventScroll: true})
  })
})()
