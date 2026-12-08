(() => {
  const musicButton = document.querySelector('[data-audio="music"]')
  const dialogueButton = document.querySelector('[data-audio="dialogue"]')
  const soundtrack = document.querySelector('#soundtrack')
  const narration = document.querySelector('#narration')
  const stage = document.querySelector('.theatre .stage')
  const silence = './media/voice/silence.wav'
  let musicEnabled = true
  let dialogueEnabled = true
  let narrationUnlocked = false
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
    narration.play().then(() => {
      narrationUnlocked = true
    }).catch(() => {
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

  function playMusic() {
    if (!musicEnabled || !soundtrack.paused) return
    soundtrack.volume = narration.paused || !started ? .27 : .1
    soundtrack.play().catch(() => {})
  }

  function startDialogue() {
    if (!dialogueEnabled) return
    update()
    if (candidate) {
      clearTimeout(pending)
      playNarration(candidate)
    } else if (!narrationUnlocked) {
      // Unlock this media element for later story cues triggered by scrolling.
      if (narration.getAttribute('src') !== silence) narration.src = silence
      narration.play().then(() => {
        narrationUnlocked = true
        if (narration.getAttribute('src') === silence) narration.pause()
      }).catch(() => {})
    }
  }

  function startAudio(event) {
    if (event.type !== 'click' && event.target.closest?.('[data-audio]')) return
    playMusic()
    startDialogue()
  }

  musicButton.hidden = false
  dialogueButton.hidden = false
  musicButton.addEventListener('click', () => {
    musicEnabled = !musicEnabled
    state(musicButton, musicEnabled)
    if (musicEnabled) playMusic()
    else soundtrack.pause()
  })
  dialogueButton.addEventListener('click', () => {
    dialogueEnabled = !dialogueEnabled
    state(dialogueButton, dialogueEnabled)
    if (dialogueEnabled) {
      started = null
      startDialogue()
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
  document.addEventListener('click', startAudio)
  document.addEventListener('keydown', startAudio)
  document.addEventListener('touchend', startAudio, { passive: true })
  playMusic()
  update()
})()
