(() => {
  const NS = 'http://www.w3.org/2000/svg'
  const source = document.querySelector('.canvas')
  const studio = document.querySelector('#pen-studio')
  const stage = document.querySelector('#pen-stage')
  const openButton = document.querySelector('#open-pen')
  const closeButton = document.querySelector('#close-pen')
  const undoButton = document.querySelector('#pen-undo')
  const shareButton = document.querySelector('#pen-share')
  const inspector = document.querySelector('#pen-inspector')
  const copyLabel = document.querySelector('#pen-copy-label')
  const copyField = document.querySelector('#pen-copy')
  const status = document.querySelector('#pen-status')
  const shareDialog = document.querySelector('#pen-share-dialog')
  const preview = document.querySelector('#pen-share-image')
  const download = document.querySelector('#pen-download')
  const copyImage = document.querySelector('#pen-copy-image')
  const shareStatus = document.querySelector('#pen-share-status')
  const fields = Object.fromEntries(['x', 'y', 'scale', 'angle'].map(key =>
    [key, document.querySelector('#pen-' + key)]
  ))
  const measure = document.createElement('canvas').getContext('2d')
  const records = []
  const history = []
  let svg, guides, selection, drag, inputTransaction, originalScroll, png, pngURL

  function shape(tag, attributes = {}) {
    const node = document.createElementNS(NS, tag)
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
    return node
  }

  function rounded(value) {
    return Math.round(value * 100) / 100
  }

  function loadArtwork() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = '../media/pen-artwork.js?v=2'
      script.onload = resolve
      script.onerror = () => {
        script.remove()
        reject(new Error('The vector artwork could not load'))
      }
      document.head.append(script)
    })
  }

  function register(drawable, name, settings = {}) {
    const wrapper = shape('g', {
      'data-vector-id': records.length,
      tabindex: '0',
      role: 'button',
      'aria-label': name,
    })
    wrapper.append(drawable)
    svg.append(wrapper)
    const bounds = wrapper.getBBox()
    if (!bounds.width && !bounds.height) {
      wrapper.remove()
      return
    }
    records.push({
      wrapper, drawable, name, bounds,
      x: 0, y: 0, scale: 100, angle: 0,
      ...settings,
    })
  }

  function renderText(record) {
    const {drawable, text, box, fontSize, fontWeight, fontFamily, lineHeight, direction} = record
    const available = Math.max(box.width, Math.min(288, svg.viewBox.baseVal.width - box.x - 16))
    measure.font = `${fontWeight} ${fontSize}px ${fontFamily}`

    const rows = ['']
    for (const word of text.trim().split(/\s+/)) {
      const index = rows.length - 1
      const next = [rows[index], word].filter(Boolean).join(' ')
      if (rows[index] && measure.measureText(next).width > available) rows.push(word)
      else rows[index] = next
    }
    drawable.replaceChildren(...rows.map((line, index) => {
      const node = shape('tspan', {x: direction === 'rtl' ? box.x + box.width : box.x, y: box.y + index * lineHeight})
      node.textContent = line
      const width = measure.measureText(line).width
      if (width > available) {
        node.setAttribute('textLength', available)
        node.setAttribute('lengthAdjust', 'spacingAndGlyphs')
      }
      return node
    }))
  }

  function textVector(element, frame) {
    if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') return
    if (element.parentElement.matches('.heading-with-art:not(.heading-edited)')) return
    const style = getComputedStyle(element)
    const fontSize = parseFloat(style.fontSize)
    const fontWeight = style.fontWeight
    const { fontFamily, direction } = style
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.3
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    const lines = []
    let child
    while ((child = walker.nextNode())) {
      if (child.parentElement.closest('.visually-hidden')) continue
      for (const match of child.textContent.matchAll(/\S+/g)) {
        range.setStart(child, match.index)
        range.setEnd(child, match.index + match[0].length)
        const rect = range.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        let line = lines.find(item => Math.abs(item.bottom - rect.bottom) < 4)
        if (!line) {
          line = {left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, words: []}
          lines.push(line)
        }
        line.left = Math.min(line.left, rect.left)
        line.right = Math.max(line.right, rect.right)
        line.words.push(match[0])
      }
    }
    if (!lines.length && element.matches('.column-count')) {
      const rect = element.getBoundingClientRect()
      const label = getComputedStyle(element, '::before').content.replace(/^["']|["']$/g, '')
      lines.push({left: rect.left + 8, right: rect.right, top: rect.top, bottom: rect.bottom, words: [label]})
    }
    if (!lines.length) return
    const text = lines.flatMap(line => line.words).join(' ')
    const node = shape('text', {
      fill: '#fff', 'font-family': fontFamily, 'font-size': fontSize, 'font-weight': fontWeight,
      direction, 'text-anchor': 'start',
    })
    for (const line of lines) {
      const item = shape('tspan', {
        x: rounded((direction === 'rtl' ? line.right : line.left) - frame.left),
        y: rounded(line.top + (line.bottom - line.top) * .81 - frame.top),
      })
      if (!element.matches('.column-count')) {
        item.setAttribute('textLength', rounded(line.right - line.left))
        item.setAttribute('lengthAdjust', 'spacingAndGlyphs')
      }
      item.textContent = line.words.join(' ')
      node.append(item)
    }
    register(node, text, {
      text, originalText: text, originalLines: node.cloneNode(true), fontSize, fontWeight, fontFamily, direction, lineHeight,
      box: {x: rounded(lines[0].left - frame.left), y: Number(node.firstElementChild.getAttribute('y')),
        width: Math.max(...lines.map(line => line.right - line.left))},
    })
  }

  function logoVectors(image, frame) {
    const file = image.getAttribute('src').split('/').pop()
    const art = window.farqArtwork[file]
    const rect = image.getBoundingClientRect()
    if (!art || !rect.width) return
    const [left, top, width] = art.viewBox
    const scale = rect.width / width
    const name = { 'farq-square.svg': 'Farq lockup', 'desk-heading.svg': 'The Desk lockup' }[file] || 'Farq wordmark'
    art.paths.forEach(([d, fillRule], index) => {
      const path = shape('path', {d, fill: '#fff', 'fill-rule': fillRule,
        transform: `translate(${rect.left - frame.left} ${rect.top - frame.top}) scale(${scale}) translate(${-left} ${-top})`})
      register(path, `${name} · path ${index + 1}`, {d})
    })
  }

  function lineVector(x1, y1, x2, y2, name) {
    const d = `M${rounded(x1)} ${rounded(y1)}L${rounded(x2)} ${rounded(y2)}`
    const node = shape('path', {d, fill: 'none', stroke: '#fff', 'stroke-opacity': '.23',
      'stroke-width': 1, 'pointer-events': 'stroke'})
    register(node, name, {d, guide: true})
  }

  function createDrawing() {
    document.body.classList.add('pen-measure')
    try {
      const frame = source.getBoundingClientRect()
      const width = Math.ceil(frame.width)
      const height = Math.ceil(frame.height)
      svg = shape('svg', {viewBox: `0 0 ${width} ${height}`, width, height,
        role: 'group', 'aria-label': 'Editable Farq artwork'})
      stage.replaceChildren(svg)
      const columns = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--columns'), 10)
      const unit = parseFloat(getComputedStyle(svg).fontSize)
      for (let index = 0; index <= columns; index++) {
        const x = frame.width * index / columns
        lineVector(x, 0, x, height, `Column guide ${index + 1}`)
      }
      for (const ratio of [.382, .618]) {
        lineVector(frame.width * ratio, 0, frame.width * ratio, height, `Ratio guide ${ratio * 100}%`)
      }
      for (let y = 0; y < height; y += unit * 4) {
        lineVector(0, y, width, y, `Horizontal guide ${y} pixels`)
      }
      source.querySelectorAll('.brand-art').forEach(image => logoVectors(image, frame))
      for (const element of source.querySelectorAll('.tile')) {
        const box = element.getBoundingClientRect()
        if (!box.width || !box.height) continue
        const x = rounded(box.left - frame.left), y = rounded(box.top - frame.top)
        const d = `M${x} ${y}h${rounded(box.width)}v${rounded(box.height)}H${x}Z`
        register(shape('path', {d, fill: 'none', stroke: '#fff', 'stroke-opacity': '.38', 'pointer-events': 'stroke'}), 'Card border', {d})
      }
      source.querySelectorAll('.bar nav a, .heading-strip span, h1, h2, .workshop-index a, p, .catalogue strong, .catalogue span, .catalogue button, footer > *')
        .forEach(element => textVector(element, frame))
      guides = shape('g', {'aria-hidden': 'true', 'data-editor-only': ''})
      svg.append(guides)
    } finally {
      document.body.classList.remove('pen-measure')
    }
  }

  function pointerPosition(event, node = svg) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(node.getScreenCTM().inverse())
  }

  // Figma's exported artwork uses absolute M/L/H/V/C/Z commands.
  function pathCoordinates(d) {
    const parts = d.match(/[a-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi) || []
    const points = []
    const arity = {M: 2, L: 2, H: 1, V: 1, C: 6, Z: 0}
    let command, x = 0, y = 0, startX = 0, startY = 0
    for (let index = 0; index < parts.length;) {
      if (/^[A-Z]$/.test(parts[index])) command = parts[index++]
      if (!(command in arity)) return null
      if (command === 'Z') { x = startX; y = startY; command = null; continue }
      const count = arity[command]
      if (index + count > parts.length || parts.slice(index, index + count).some(item => !Number.isFinite(Number(item)))) return null
      const horizontal = command === 'V' ? null : index + Math.max(0, count - 2)
      const vertical = command === 'H' ? null : index + count - 1
      if (horizontal !== null) x = Number(parts[horizontal])
      if (vertical !== null) y = Number(parts[vertical])
      points.push({x, y, horizontal, vertical})
      index += count
      if (command === 'M') { startX = x; startY = y; command = 'L' }
    }
    return {parts, points}
  }

  function drawSelection() {
    guides.replaceChildren()
    if (!selection) return
    const {wrapper, drawable} = selection
    const screen = svg.getScreenCTM()
    const transform = screen.inverse().multiply(wrapper.getScreenCTM())
    const group = shape('g', {transform: transform.toString(), 'pointer-events': 'none'})
    const box = wrapper.getBBox()
    group.append(shape('rect', {x: box.x, y: box.y, width: Math.max(box.width, 1), height: Math.max(box.height, 1),
      fill: 'none', stroke: '#ff94a3', 'stroke-width': 1, 'stroke-dasharray': '3 4', 'vector-effect': 'non-scaling-stroke'}))
    guides.append(group)
    const path = selection.d && pathCoordinates(selection.d)
    if (!path) return
    const matrix = screen.inverse().multiply(drawable.getScreenCTM())
    const radius = 3.5 / Math.abs(screen.a)
    const shown = []
    path.points.forEach((point, index) => {
      const {x, y} = new DOMPoint(point.x, point.y).matrixTransform(matrix)
      if (shown.some(other => Math.hypot(x - other.x, y - other.y) < radius * 2.2)) return
      shown.push({x, y})
      guides.append(shape('circle', {cx: x, cy: y, r: radius, fill: '#ff94a3', stroke: '#140d10',
        'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'data-point-index': index}))
    })
  }

  function syncControls() {
    inspector.hidden = !selection
    if (!selection) return
    copyLabel.hidden = selection.text === undefined
    if (!copyLabel.hidden) copyField.value = selection.text
    for (const [name, input] of Object.entries(fields)) input.value = rounded(selection[name])
  }

  function select(record) {
    if (selection !== record) {
      inputTransaction = null
      selection?.wrapper.removeAttribute('data-selected')
      selection = record
      selection?.wrapper.setAttribute('data-selected', '')
      status.textContent = selection ? `Selected ${selection.name}` : 'Selection cleared'
    }
    syncControls()
    drawSelection()
  }

  function applyTransform(record) {
    const {x, y, scale, angle, bounds} = record
    const cx = bounds.x + bounds.width / 2
    const cy = bounds.y + bounds.height / 2
    record.wrapper.setAttribute('transform', `translate(${x} ${y}) translate(${cx} ${cy}) rotate(${angle}) scale(${scale / 100}) translate(${-cx} ${-cy})`)
  }

  function remember(record) {
    const {x, y, scale, angle, text, d} = record
    history.push({record, state: {x, y, scale, angle, text, d}})
    undoButton.disabled = false
  }

  function undo() {
    const entry = history.pop()
    if (!entry) return
    const {record, state} = entry
    Object.assign(record, state)
    if (record.d !== undefined) record.drawable.setAttribute('d', record.d)
    if (record.text !== undefined) {
      if (record.text === record.originalText) {
        record.drawable.replaceChildren(...record.originalLines.cloneNode(true).children)
      } else renderText(record)
    }
    applyTransform(record)
    select(record)
    undoButton.disabled = history.length === 0
  }

  inspector.addEventListener('submit', event => event.preventDefault())
  function beginInputEdit(field) {
    if (inputTransaction?.field === field && inputTransaction.record === selection) return
    remember(selection)
    inputTransaction = {field, record: selection}
  }

  for (const [key, field] of Object.entries(fields)) {
    field.addEventListener('input', () => {
      const value = field.valueAsNumber
      if (!selection || !Number.isFinite(value) || !field.checkValidity() || selection[key] === value) return
      beginInputEdit(field)
      selection[key] = value
      applyTransform(selection)
      drawSelection()
    })
    field.addEventListener('blur', () => {
      inputTransaction = null
      if (selection) field.value = rounded(selection[key])
    })
  }
  copyField.addEventListener('input', () => {
    const value = copyField.value.trim()
    if (!selection || !value || selection.text === value) return
    beginInputEdit(copyField)
    selection.text = value
    renderText(selection)
    drawSelection()
  })
  copyField.addEventListener('blur', () => {
    inputTransaction = null
    if (!copyField.value.trim()) syncControls()
  })
  document.querySelector('#pen-clear').addEventListener('click', () => select(null))
  undoButton.addEventListener('click', undo)

  stage.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      const hit = event.target.closest('[data-vector-id]')
      if (!hit) return
      event.preventDefault()
      select(records[Number(hit.dataset.vectorId)])
      fields.x.focus()
    }
  })
  document.addEventListener('keydown', event => {
    if (studio.hidden) return
    if (event.key === 'Escape' && !shareDialog.open) {
      if (selection) select(null)
      else leavePen()
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' &&
        !event.target.closest?.('input, textarea, select, [contenteditable]') && !shareDialog.open) {
      event.preventDefault()
      undo()
    }
  })

  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.target.closest('svg')) return
    const handle = event.target.closest('[data-point-index]')
    const target = event.target.closest('[data-vector-id]')
    if (handle && selection) {
      const path = pathCoordinates(selection.d)
      drag = {record: selection, path, point: path.points[Number(handle.dataset.pointIndex)], pointerId: event.pointerId}
    } else if (target) {
      const record = records[Number(target.dataset.vectorId)]
      select(record)
      const start = pointerPosition(event)
      drag = {record, start, x: record.x, y: record.y, pointerId: event.pointerId}
    } else select(null)
    if (drag) stage.setPointerCapture(event.pointerId)
  })
  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return
    const {record, start, point, path} = drag
    const current = pointerPosition(event, point ? record.drawable : svg)
    if (!drag.changed) { remember(record); drag.changed = true }
    if (point) {
      if (point.horizontal !== null) path.parts[point.horizontal] = rounded(current.x)
      if (point.vertical !== null) path.parts[point.vertical] = rounded(current.y)
      record.d = path.parts.join(' ')
      record.drawable.setAttribute('d', record.d)
    } else {
      record.x = rounded(drag.x + current.x - start.x)
      record.y = rounded(drag.y + current.y - start.y)
      applyTransform(record)
      fields.x.value = record.x
      fields.y.value = record.y
    }
    drawSelection()
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(name, event => {
      if (drag?.pointerId === event.pointerId) drag = null
    })
  }

  openButton.addEventListener('click', enterPen)
  closeButton.addEventListener('click', leavePen)

  function setPenMode(active) {
    document.body.classList.toggle('pen-active', active)
    source.inert = active
    openButton.setAttribute('aria-expanded', String(active))
    openButton.setAttribute('aria-pressed', String(active))
    closeButton.setAttribute('aria-pressed', String(!active))
    undoButton.hidden = shareButton.hidden = !active
  }

  async function enterPen() {
    if (!studio.hidden) return
    originalScroll = window.scrollY
    openButton.disabled = true
    try {
      if (!window.farqArtwork) await loadArtwork()
      await document.fonts?.ready
      studio.hidden = false
      if (!svg) createDrawing()
      setPenMode(true)
    } catch {
      svg = null
      records.length = 0
      stage.replaceChildren()
      studio.hidden = true
      setPenMode(false)
      openButton.title = 'Retry Pen tool'
    } finally {
      openButton.disabled = false
    }
    if (!studio.hidden) openButton.focus({preventScroll: true})
  }

  function leavePen() {
    if (studio.hidden) return
    select(null)
    studio.hidden = true
    setPenMode(false)
    closeButton.focus({preventScroll: true})
    window.scrollTo({top: originalScroll, behavior: 'instant'})
  }

  async function imageFromDrawing() {
    const artwork = svg.cloneNode(true)
    artwork.querySelectorAll('[data-editor-only]').forEach(element => element.remove())
    const {width, height} = svg.viewBox.baseVal
    artwork.prepend(shape('rect', {width, height, fill: '#080808'}))
    const scale = Math.min(2, 4096 / Math.max(width, height))
    const rasterWidth = Math.max(1, Math.round(width * scale))
    const rasterHeight = Math.max(1, Math.round(height * scale))
    artwork.setAttribute('width', rasterWidth)
    artwork.setAttribute('height', rasterHeight)
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(artwork)], {type: 'image/svg+xml;charset=utf-8'}))
    const image = new Image()
    try {
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = rasterWidth
      canvas.height = rasterHeight
      canvas.getContext('2d').drawImage(image, 0, 0, rasterWidth, rasterHeight)
      return await new Promise((resolve, reject) =>
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not create PNG')), 'image/png'))
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  shareButton.addEventListener('click', async () => {
    shareButton.disabled = true
    shareButton.title = 'Preparing PNG…'
    try {
      png = await imageFromDrawing()
      if (studio.hidden) return
      if (pngURL) URL.revokeObjectURL(pngURL)
      pngURL = URL.createObjectURL(png)
      preview.src = pngURL
      download.href = pngURL
      copyImage.hidden = !(typeof ClipboardItem === 'function' && navigator.clipboard?.write)
      shareStatus.textContent = ''
      shareDialog.showModal()
    } catch {
      status.classList.remove('visually-hidden')
      status.textContent = 'The PNG could not be prepared. Please try again.'
    } finally {
      shareButton.disabled = false
      shareButton.title = 'Share screenshot'
    }
  })
  copyImage.addEventListener('click', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png': png})])
      shareStatus.textContent = 'PNG copied. Paste it into your WhatsApp chat.'
    } catch {
      shareStatus.textContent = 'Copy is unavailable here. Use Save PNG and attach the file in WhatsApp.'
    }
  })
})()
