(() => {
  const musicButton = document.querySelector('[data-audio="music"]')
  const dialogueButton = document.querySelector('[data-audio="dialogue"]')
  const soundtrack = document.querySelector('#soundtrack')
  const narration = document.querySelector('#narration')
  const stage = document.querySelector('.theatre .stage')
  let dialogueEnabled = false
  let candidate = null
  let started = null
  let pending
  let highlighted

  function resetHighlight() {
    highlighted?.removeAttribute('data-voice-pending')
    highlighted = undefined
  }

  function stopNarration() {
    clearTimeout(pending)
    narration.pause()
    resetHighlight()
    soundtrack.volume = .27
  }

  function playNarration(id) {
    if (!dialogueEnabled || !id || id === started) return
    started = id
    narration.src = './media/voice/' + id + '.wav?v=4'
    narration.play().catch(() => {
      if (started === id) started = null
    })
  }

  function activeCue() {
    if (location.hash === '#404' || location.hash === '#understand') return null
    return stage.dataset.storyCue || null
  }

  function update() {
    if (!dialogueEnabled) return
    const current = activeCue()
    if (candidate === current) return
    candidate = current
    started = null
    stopNarration()
    if (current) pending = setTimeout(() => playNarration(current), 150)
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
  narration.addEventListener('playing', () => {
    if (!dialogueEnabled || !started) return
    soundtrack.volume = .1
    const title = document.getElementById(started)?.querySelector('[data-spoken-at]')
    if (title && narration.currentTime < Number(title.dataset.spokenAt)) {
      highlighted = title
      title.setAttribute('data-voice-pending', '')
    }
  })
  narration.addEventListener('timeupdate', () => {
    if (highlighted && narration.currentTime >= Number(highlighted.dataset.spokenAt)) resetHighlight()
  })
  narration.addEventListener('ended', () => {
    soundtrack.volume = .27
    resetHighlight()
  })
  document.addEventListener('farq:story-cue', update)
  window.addEventListener('hashchange', update)
})()
