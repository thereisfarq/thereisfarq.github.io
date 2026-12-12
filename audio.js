(() => {
  const musicButton = document.querySelector('[data-audio="music"]')
  const dialogueButton = document.querySelector('[data-audio="dialogue"]')
  const soundtrack = document.querySelector('#soundtrack')
  const narration = document.querySelector('#narration')
  const stage = document.querySelector('.theatre .stage')
  const invitation = document.querySelector('.audio-invite')
  const musicInvite = invitation.querySelector('[data-audio-invite="music"]')
  const narrationInvite = invitation.querySelector('[data-audio-invite="dialogue"]')
  const silence = './media/voice/silence.wav'
  const narrationFormat = narration.canPlayType('audio/flac') ? 'flac' : 'wav'
  const musicIntro = 2.2
  let dialogueEnabled = false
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
    narration.src = './media/voice/' + id + '.' + narrationFormat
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
    const label = button === musicButton
      ? (enabled ? 'Mute music' : 'Play music')
      : (enabled ? 'Mute narration' : 'Enable narration')
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(enabled))
    button.title = label
  }

  function playMusic() {
    // Begin at the first audible note of the original recording.
    if (soundtrack.currentTime === 0) soundtrack.currentTime = musicIntro
    soundtrack.volume = narration.paused || !started ? .27 : .1
    soundtrack.play().catch(() => state(musicButton, !soundtrack.paused))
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

  function toggleMusic() {
    if (soundtrack.paused) playMusic()
    else soundtrack.pause()
  }

  function toggleDialogue() {
    dialogueEnabled = !dialogueEnabled
    state(dialogueButton, dialogueEnabled)
    if (dialogueEnabled) {
      dismissInvite(narrationInvite, dialogueButton)
      started = null
      startDialogue()
    } else {
      stopNarration()
    }
  }

  function dismissInvite(hint, control) {
    const focused = document.activeElement === hint
    hint.hidden = true
    if (focused) control.focus({ preventScroll: true })
  }

  musicButton.hidden = false
  dialogueButton.hidden = false
  invitation.hidden = Boolean(location.hash && location.hash !== '#opening')
  if ('IntersectionObserver' in window) {
    const openingInView = new IntersectionObserver(([entry]) => {
      invitation.hidden = entry.intersectionRatio < .55
    }, { threshold: .55 })
    openingInView.observe(document.querySelector('#opening'))
  }
  soundtrack.addEventListener('play', () => state(musicButton, true))
  soundtrack.addEventListener('playing', () => dismissInvite(musicInvite, musicButton))
  soundtrack.addEventListener('pause', () => state(musicButton, false))
  musicButton.addEventListener('click', toggleMusic)
  musicInvite.addEventListener('click', toggleMusic)
  narrationInvite.addEventListener('click', toggleDialogue)
  dialogueButton.addEventListener('click', toggleDialogue)
  musicButton.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !navigator.connection?.saveData) soundtrack.preload = 'metadata'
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
