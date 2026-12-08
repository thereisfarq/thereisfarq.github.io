(() => {
  const toggle = document.querySelector('.sound-button')
  const soundtrack = document.querySelector('#soundtrack')
  const narration = document.querySelector('#narration')
  const frames = [...document.querySelectorAll('[data-beat], #thanks')]
  const routeAudio = new Set(['404', 'understand'])
  let enabled = false
  let candidate = null
  let started = null
  let pending
  let frame

  function stopNarration() {
    clearTimeout(pending)
    narration.pause()
    soundtrack.volume = .27
  }

  function playNarration(id) {
    if (!enabled || !id || id === started) return
    started = id
    narration.src = './media/voice/' + id + '.wav'
    narration.play().catch(() => {
      if (started === id) started = null
    })
  }

  function activeCue() {
    const route = location.hash.slice(1)
    if (routeAudio.has(route)) return route
    const point = innerHeight * .59
    return frames.find(section => {
      const box = section.getBoundingClientRect()
      return box.top <= point && box.bottom > point
    })?.id ?? null
  }

  function update() {
    frame = undefined
    if (!enabled) return
    const current = activeCue()
    if (candidate === current) return
    candidate = current
    started = null
    stopNarration()
    if (current) pending = setTimeout(() => playNarration(current), 180)
  }

  function schedule() {
    if (enabled && frame === undefined) frame = requestAnimationFrame(update)
  }

  toggle.hidden = false
  toggle.addEventListener('click', () => {
    enabled = !enabled
    const label = enabled ? 'Mute sound' : 'Enable sound'
    toggle.setAttribute('aria-label', label)
    toggle.setAttribute('aria-pressed', String(enabled))
    toggle.title = label
    if (enabled) {
      soundtrack.volume = .27
      soundtrack.play().catch(() => {})
      started = null
      candidate = activeCue()
      playNarration(candidate)
    } else {
      stopNarration()
      soundtrack.pause()
    }
  })
  narration.addEventListener('playing', () => { if (enabled) soundtrack.volume = .1 })
  narration.addEventListener('ended', () => { soundtrack.volume = .27 })
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  window.addEventListener('hashchange', schedule)
})()
