(() => {
  const controls = document.querySelector('[data-site-controls]')
  if (!controls) return
  const page = controls.dataset.siteControls
  const music = "<button type=\"button\" class=\"sound-button\" data-audio=\"music\" aria-label=\"Play music\" aria-pressed=\"false\" title=\"Play music\" hidden>\n      <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M10 17.5V4c2.5 2 3.5 4.5 8 4.5\"/><ellipse cx=\"7\" cy=\"17.5\" rx=\"3\" ry=\"2.5\"/><path class=\"sound-muted\" d=\"m4 4 16 16\"/></svg>\n    </button>"
  const motion = "<button type=\"button\" class=\"sound-button\" data-motion-toggle aria-label=\"Full animations\" aria-pressed=\"true\" title=\"Full animations\" hidden>\n      <svg class=\"motion-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\">\n        <path d=\"M8.5 17.5C7 17.2 6.2 16 6.7 15s1.6-1.1 2.3-.7c.8-1.7 2.7-2.6 4.5-2.2l1.1-1.8-2.3-4.4c-.4-.8.4-1.6 1.2-1.2l3.6 3.8 1-4.3c.2-.9 1.5-.8 1.6.2l.1 5.4 2.1 1.9c.9.8.4 2.2-.8 2.4l-2.2.2-1.1 2.2 1.6 2h-4.2l-1.4-1.8m-3.9-1c1 0 1.7.8 1.7 1.8l1.3 1H8.5\"/>\n        <path class=\"motion-trail\" d=\"M2 11h6M1.5 15h3\"/>\n        <path class=\"motion-trail-broken\" d=\"M2 11h1.4m2.6 0h2M1.5 15h.6m1.9 0h.5\"/>\n      </svg>\n    </button>"
  const narration = "<button type=\"button\" class=\"sound-button\" data-audio=\"dialogue\" aria-label=\"Enable narration\" aria-pressed=\"false\" title=\"Enable narration\" hidden>\n      <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M20 10.5a6.5 6.5 0 0 1-6.5 6.5H9l-4 3v-5a6.5 6.5 0 0 1 4.5-11h4a6.5 6.5 0 0 1 6.5 6.5ZM9 10.5v1.25m3-3v4.5m3-3v1.25\"/><path class=\"sound-muted\" d=\"m4 4 16 16\"/></svg>\n    </button>"
  const type = "<button type=\"button\" class=\"sound-button\" data-type-toggle aria-label=\"Type tool\" aria-pressed=\"false\" title=\"Type tool\" hidden>\n      <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 7V5h16v2M12 5v14m-4 0h8\"/></svg>\n    </button>"
  controls.insertAdjacentHTML('afterbegin', motion + music + (page === 'home' ? narration : '') + (page === 'desk' ? type : ''))

  const root = document.documentElement
  const speed = controls.querySelector('[data-motion-toggle]')
  const reduced = () => root.dataset.motion === 'reduced'
  try {
    if (localStorage.getItem('farq-motion') === 'reduced') root.dataset.motion = 'reduced'
  } catch {}
  function updateMotionButton() {
    const label = reduced() ? 'Reduced animations' : 'Full animations'
    speed.setAttribute('aria-pressed', String(!reduced()))
    speed.setAttribute('aria-label', label)
    speed.title = label
  }
  updateMotionButton()
  speed.hidden = false
  speed.addEventListener('click', () => {
    if (reduced()) delete root.dataset.motion
    else root.dataset.motion = 'reduced'
    try { localStorage.setItem('farq-motion', reduced() ? 'reduced' : 'full') } catch {}
    updateMotionButton()
    document.dispatchEvent(new Event('farq:motion'))
  })

  const soundtrack = document.createElement('audio')
  soundtrack.id = 'soundtrack'
  soundtrack.preload = 'none'
  soundtrack.loop = true
  soundtrack.src = new URL('./media/jaago.mp3?v=3', document.currentScript.src).href
  document.body.append(soundtrack)
})()
