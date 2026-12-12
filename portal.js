(() => {
  const entry = document.querySelector('.portal-entry')
  const source = document.querySelector('.outpost-doorway')
  const reduced = () => document.documentElement.dataset.motion === 'reduced'
  const svgNS = 'http://www.w3.org/2000/svg'
  const origin = location.origin === 'null' ? '*' : location.origin
  const dimensions = ['x', 'y', 'width', 'height', 'size']
  const tiles = ['tools', 'play', 'journal']
  let transition

  function vector(name, attrs) {
    const item = document.createElementNS(svgNS, name)
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value)
    return item
  }

  function bounds(element) {
    const { x, y, width, height } = element.getBoundingClientRect()
    const text = element.querySelector('h1, h2') || element
    return { x, y, width, height, size: parseFloat(getComputedStyle(text).fontSize) }
  }

  function label(text, title = false) {
    const glyph = vector('text', {
      'dominant-baseline': 'central', 'text-anchor': 'middle',
      class: title ? 'portal-text portal-title' : 'portal-text',
    })
    glyph.textContent = text
    return glyph
  }

  function position(glyph, x, y, size, opacity) {
    glyph.setAttribute('x', x)
    glyph.setAttribute('y', y)
    glyph.setAttribute('font-size', size)
    glyph.setAttribute('opacity', opacity)
  }

  function clear() {
    if (!transition) return
    clearTimeout(transition.deadline)
    clearTimeout(transition.settle)
    transition.layer.remove()
    document.body.classList.remove('portal-open')
    transition = undefined
  }

  function buildPlan(svg, boxes) {
    const startTitle = source.querySelector('[data-portal="title"]')
    const startIntro = source.querySelector('[data-portal="intro"]')
    const parts = ['title', 'intro', ...tiles].map(key => {
      const element = key === 'title' ? startTitle : key === 'intro' ? startIntro : entry
      const start = bounds(element)
      const end = boxes.find(box => box.name === key)
      if (!dimensions.every(dimension => Number.isFinite(end?.[dimension]))) return null
      const outline = vector('rect', { rx: '1', pathLength: '1', fill: 'none', class: 'portal-outline' })
      const art = key === 'title' && startTitle.matches(':not(.heading-edited)') ? startTitle.querySelector('.heading-art') : null
      const glyph = key === 'intro' || art ? null : label(key === 'title' ? startTitle.querySelector('h2').textContent : end.text, key === 'title')
      const image = art ? vector('image', { href: art.getAttribute('src'), preserveAspectRatio: 'xMidYMid meet' }) : null
      svg.append(outline)
      if (glyph) svg.append(glyph)
      if (image) svg.append(image)
      return { key, start, end, outline, glyph, image }
    })
    if (parts.some(part => !part)) return null
    const entryLabel = label(entry.textContent)
    svg.append(entryLabel)
    return { parts, entryLabel }
  }

  function paint(plan, progress) {
    const amount = progress * progress * (3 - 2 * progress)
    const opacity = Math.max(0, Math.min(1, (progress - .23) * 2.3))
    for (const { key, start, end, outline, glyph, image } of plan.parts) {
      const blend = name => start[name] + (end[name] - start[name]) * amount
      const [x, y, width, height, size] = dimensions.map(blend)
      for (const [name, value] of Object.entries({ x, y, width, height })) {
        outline.setAttribute(name, value)
        image?.setAttribute(name, value)
      }
      if (key === 'play' || key === 'journal') outline.setAttribute('opacity', opacity)
      if (glyph) position(glyph, x + width / 2, y + height / 2, size, key === 'title' ? 1 : opacity)
      if (key === 'tools') {
        position(plan.entryLabel, start.x + start.width / 2, start.y + start.height / 2, start.size, 1 - opacity)
      }
    }
  }

  entry.addEventListener('click', event => {
    if (reduced() || event.defaultPrevented || event.button > 0 || event.metaKey || event.shiftKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    if (transition) return

    const layer = document.createElement('div')
    layer.className = 'portal'
    const next = document.createElement('iframe')
    next.title = 'Preview of The Desk'
    next.className = 'portal-page'
    next.tabIndex = -1
    next.setAttribute('aria-hidden', 'true')
    next.src = entry.href
    const svg = vector('svg', { class: 'portal-drawing', 'aria-hidden': 'true' })
    const skip = document.createElement('a')
    skip.href = entry.href
    skip.className = 'portal-skip'
    skip.textContent = 'Skip transition'

    const current = { layer, next, svg, started: false }
    transition = current
    current.arrive = () => { if (transition === current) location.assign(entry.href) }
    next.addEventListener('load', () => next.contentWindow.postMessage('farq:measure-desk', origin), { once: true })
    layer.append(next, svg, skip)
    document.body.classList.add('portal-open')
    document.body.append(layer)
    skip.focus({ preventScroll: true })
    current.deadline = setTimeout(current.arrive, 2800)
  })

  window.addEventListener('message', event => {
    const current = transition
    if (!current || current.started || event.source !== current.next.contentWindow ||
        (origin !== '*' && event.origin !== origin) || event.data?.type !== 'farq:desk-layout' ||
        !Array.isArray(event.data.boxes)) return
    current.started = true
    clearTimeout(current.deadline)
    const { layer, svg } = current
    const plan = reduced() ? null : buildPlan(svg, event.data.boxes)
    if (!plan) {
      layer.classList.add('portal-settled')
      current.deadline = setTimeout(current.arrive, 300)
      return
    }

    paint(plan, 0)
    layer.classList.add('portal-moving')
    const begun = performance.now()
    const step = time => {
      if (transition !== current) return
      const elapsed = Math.max(0, time - begun)
      paint(plan, Math.min(1, elapsed / 560))
      if (elapsed < 560) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    current.settle = setTimeout(() => layer.classList.add('portal-settled'), 500)
    current.deadline = setTimeout(current.arrive, 930)
  })

  window.addEventListener('pageshow', clear)
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !transition) return
    clear()
    entry.focus({ preventScroll: true })
  })
})()
