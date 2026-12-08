(() => {
  const musicButton = document.querySelector('[data-audio="music"]')
  const dialogueButton = document.querySelector('[data-audio="dialogue"]')
  const soundtrack = document.querySelector('#soundtrack')
  const narration = document.querySelector('#narration')
  const frames = [...document.querySelectorAll('[data-beat]')]
  const footer = document.querySelector('#thanks')
  const routeAudio = new Set(['404', 'understand'])
  let dialogueEnabled = false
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
    if (!dialogueEnabled || !id || id === started) return
    started = id
    narration.src = './media/voice/' + id + '.wav?v=2'
    narration.play().catch(() => {
      if (started === id) started = null
    })
  }

  function activeCue() {
    const route = location.hash.slice(1)
    if (routeAudio.has(route)) return route
    const thanks = footer.getBoundingClientRect()
    if (thanks.top < innerHeight * .9 && thanks.bottom > 0) return footer.id
    const point = innerHeight * .59
    return frames.find(section => {
      const box = section.getBoundingClientRect()
      return box.top <= point && box.bottom > point
    })?.id ?? null
  }

  function update() {
    frame = undefined
    if (!dialogueEnabled) return
    const current = activeCue()
    if (candidate === current) return
    candidate = current
    started = null
    stopNarration()
    if (current) pending = setTimeout(() => playNarration(current), 180)
  }

  function schedule() {
    if (dialogueEnabled && frame === undefined) frame = requestAnimationFrame(update)
  }

  function state(button, enabled) {
    const label = (enabled ? 'Mute ' : 'Enable ') + button.dataset.audio
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(enabled))
    button.title = label
  }

  musicButton.hidden = false
  dialogueButton.hidden = false
  musicButton.addEventListener('click', () => {
    if (soundtrack.paused) {
      state(musicButton, true)
      soundtrack.volume = narration.paused ? .27 : .1
      soundtrack.play().catch(() => state(musicButton, false))
    } else {
      soundtrack.pause()
      state(musicButton, false)
    }
  })
  dialogueButton.addEventListener('click', () => {
    dialogueEnabled = !dialogueEnabled
    state(dialogueButton, dialogueEnabled)
    if (dialogueEnabled) {
      started = null
      candidate = activeCue()
      if (candidate) playNarration(candidate)
      else {
        // Allow later scroll cues to play on browsers that require a gesture for each media element.
        narration.src = './media/voice/silence.wav'
        narration.play().then(() => {
          if (narration.getAttribute('src') === './media/voice/silence.wav') narration.pause()
        }).catch(() => {})
      }
    } else {
      stopNarration()
    }
  })
  narration.addEventListener('playing', () => { if (dialogueEnabled && started) soundtrack.volume = .1 })
  narration.addEventListener('ended', () => { soundtrack.volume = .27 })
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  window.addEventListener('hashchange', schedule)
})()
