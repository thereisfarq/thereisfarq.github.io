const stage = document.querySelector('.stage')
const artwork = document.querySelector('.original-mark')
const root = document.documentElement
const motionToggle = document.querySelector('[data-motion-toggle]')
const reducedMotion = () => root.dataset.motion === 'reduced'

if (root.classList.contains('opening-pending')) {
  const loader = document.querySelector('.opening-loader')
  const words = [...loader.querySelectorAll('[lang]')]
  let visibleWord = 0
  const rotation = setInterval(() => {
    words[visibleWord].hidden = true
    visibleWord = (visibleWord + 1) % words.length
    words[visibleWord].hidden = false
  }, 160)
  Promise.race([
    Promise.allSettled([
      document.querySelector('.backdrop').decode(),
      document.fonts?.load('1em Bebas'),
    ]),
    new Promise(resolve => setTimeout(resolve, 1800)),
  ]).then(() => {
    clearInterval(rotation)
    if (getComputedStyle(loader).visibility === 'visible') root.classList.add('opening-reveal')
    root.classList.remove('opening-pending')
  })
}

const frames = [...document.querySelectorAll('[data-beat]')]
const captions = frames.map(section => section.querySelector('.line'))
const discoveries = ['tusk', 'trunk', 'flank', 'tail', 'leg'].map(id => ({
  id,
  frame: frames.findIndex(section => section.id === id),
}))
const navigation = [...document.querySelectorAll('.bar nav a')].reverse().map(link => ({
  link, section: document.getElementById(link.hash.slice(1)),
}))
const touch = matchMedia('(pointer: coarse), (max-width: 44rem)')
const ending = document.querySelector('#understand')
const endingTitle = document.querySelector('#understand-title')
const endingWords = [...ending.querySelectorAll('.ending-word > span')]
const endingContinue = ending.querySelector('.ending-continue')
const work = document.querySelector('#work')
const pageContent = document.querySelectorAll('body > :is(header, main, footer, .skip)')
// Each shot carries the original artwork’s framing, border visibility, and cast visibility.
const shots = [
  [72.65, 113.25, 1.98, 1, 0],
  [78.5, 114, 2.18, 0, 1],
  [78.5, 114, 2.18, 0, 0],
  [35, 84, 5.55, 0, 0],
  [54, 32, 5.4, 0, 0],
  [113, 141, 5.1, 0, 0],
  [125, 194, 5.5, 0, 0],
  [70, 194, 5.25, 0, 0],
  [78.5, 114, 2.18, 0, 1],
  [72.65, 113.25, 1.98, 1, 0],
  [72.65, 113.25, 1.98, 1, 0],
]
const clamp = n => Math.min(1, Math.max(0, n))
const mix = (a, b, factor) => a + (b - a) * factor
const ease = n => n * n * (3 - 2 * n)
let request
let camera
let lastTime
let navSection
let endingTimer
let wordIndex = 0
let geometry
let drawnCamera
let lightsOn = false
let storyCue = null
let captionsWereReduced = false
let previousReading
let inkGeometry
const previousInk = []
const previousTravel = []
const stageProperties = new Map()

function setStageProperty(name, value) {
  if (stageProperties.get(name) === value) return
  stage.style.setProperty(name, value)
  stageProperties.set(name, value)
}

function setStoryCue(id) {
  if (id === storyCue) return
  storyCue = id
  stage.dataset.storyCue = id ?? ''
  document.dispatchEvent(new Event('farq:story-cue'))
}

function measureScene() {
  const top = scrollY
  const positions = frames.map(section => section.getBoundingClientRect())
  const height = stage.clientHeight
  const stickyTop = parseFloat(getComputedStyle(stage).top) || 0
  const centers = positions.map(box => top + box.top + box.height / 2)
  const storyEnd = top + positions[positions.length - 1].bottom
  const sections = navigation.map(({ link, section }) => ({
    link, top: top + section.getBoundingClientRect().top,
  }))
  return { height, stickyTop, centers, storyEnd, sections }
}

function paintCaptions(reading, height, centers) {
  if (reducedMotion()) {
    if (captionsWereReduced) return
    captionsWereReduced = true
    captions.forEach(caption => {
      caption.style.removeProperty('--line-ink')
      caption.style.removeProperty('--line-travel')
    })
    previousInk.length = 0
    previousTravel.length = 0
    return
  }
  if (!captionsWereReduced && reading === previousReading && geometry === inkGeometry) return
  captionsWereReduced = false
  previousReading = reading
  inkGeometry = geometry
  const range = touch.matches ? 1.55 : 2.2
  const travelLimit = touch.matches ? 12 : 24
  captions.forEach((caption, i) => {
    const distance = (centers[i] - reading) / height
    const ink = ease(clamp(1 - Math.abs(distance) * range)).toFixed(3)
    const travel = Math.round(Math.max(-travelLimit, Math.min(travelLimit, distance * travelLimit * 2)))
    if (ink !== previousInk[i]) caption.style.setProperty('--line-ink', ink)
    if (travel !== previousTravel[i]) caption.style.setProperty('--line-travel', `${travel}px`)
    previousInk[i] = ink
    previousTravel[i] = travel
  })
}

function paint(time) {
  request = undefined
  if (location.hash === '#understand' || location.hash === '#404') {
    if (lightsOn) stage.classList.remove('story-lit')
    lightsOn = false
    camera = undefined
    setStoryCue(null)
    return
  }
  geometry ??= measureScene()
  const { height, stickyTop, centers, storyEnd, sections } = geometry
  if (!height) return
  const scroll = Math.max(0, scrollY)
  const reading = Math.min(scroll + stickyTop, storyEnd - height) + height / 2
  const navigationLine = scroll + innerHeight * .58
  const visible = sections.find(({ link, top }) => top < navigationLine &&
    (link.hash !== '#story' || storyEnd > navigationLine))?.link
  if (visible !== navSection) {
    navSection?.removeAttribute('aria-current')
    visible?.setAttribute('aria-current', 'location')
    navSection = visible
  }
  const storyRemaining = storyEnd - scroll - stickyTop
  if (storyRemaining < 1) {
    if (lightsOn) stage.classList.remove('story-lit')
    lightsOn = false
    camera = undefined
    setStoryCue(null)
    return
  }
  const next = centers.findIndex(center => center >= reading)
  const right = next < 0 ? centers.length - 1 : next
  const left = Math.max(right - 1, 0)
  const span = centers[right] - centers[left]
  const contact = span > 0 ? clamp((reading - centers[left]) / span) : 0
  const target = left + contact
  const beat = frames[Math.round(target)]
  setStoryCue(beat === frames[0] ? null : beat.id)
  if (camera === undefined || Math.abs(camera - target) > .9) camera = target
  const elapsed = Math.min(60, time - (lastTime ?? time - 16))
  lastTime = time
  if (reducedMotion()) {
    camera = Math.round(target)
  } else {
    const slack = touch.matches ? .11 : .18
    camera = Math.max(target - slack, Math.min(target + slack, camera))
    camera = mix(camera, target, 1 - Math.exp(-elapsed / (touch.matches ? 30 : 42)))
    if (Math.abs(camera - target) > .001) schedule()
    else camera = target
  }
  paintCaptions(reading, height, centers)
  const progressLight = reducedMotion() ? (target > .8 ? .65 : 0) : ease(clamp((target - .55) / .5))
  const light = progressLight * ease(clamp(storyRemaining / (height * .28)))
  const showLights = light > .005
  if (showLights !== lightsOn) {
    stage.classList.toggle('story-lit', showLights)
    lightsOn = showLights
  }
  if (showLights) setStageProperty('--story-light', light.toFixed(3))
  if (camera === drawnCamera) return
  drawnCamera = camera
  const back = Math.floor(camera)
  const forward = Math.min(shots.length - 1, back + 1)
  const progress = ease(camera - back)
  const [x, y, scale, binding, cast] = shots[back].map((value, i) => mix(value, shots[forward][i], progress))
  const offsetX = (310 - x * scale).toFixed(3)
  const offsetY = (310 - y * scale).toFixed(3)
  artwork.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale.toFixed(4)})`
  setStageProperty('--binding', binding.toFixed(3))
  setStageProperty('--cast', cast.toFixed(3))
  const coverFigures = 1 - ease(clamp(camera / .56))
  for (const { id, frame } of discoveries) {
    const discovered = ease(clamp((camera - frame + .44) / .44))
    setStageProperty('--figure-' + id, Math.max(coverFigures, discovered).toFixed(3))
  }
  setStageProperty('--story-focus', ease(clamp(camera)).toFixed(3))
  setStageProperty('--ending-focus', ease(clamp((camera - 8.65) / .6)).toFixed(3))
  setStageProperty('--scenery-x', `${((78.5 - x) / 6).toFixed(2)}px`)
  setStageProperty('--scenery-y', `${((114 - y) / 7).toFixed(2)}px`)
  setStageProperty('--scenery-scale', (1 + (scale - 2) * .038).toFixed(4))
}

function schedule() {
  if (request === undefined) request = requestAnimationFrame(paint)
}

function invalidateScene() {
  geometry = undefined
  schedule()
}

window.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', invalidateScene)
window.visualViewport?.addEventListener('resize', schedule)
function updateMotionControl() {
  motionToggle.setAttribute('aria-pressed', String(!reducedMotion()))
}

motionToggle.hidden = false
updateMotionControl()
motionToggle.addEventListener('click', () => {
  if (reducedMotion()) delete root.dataset.motion
  else root.dataset.motion = 'reduced'
  try {
    localStorage.setItem('farq-motion', reducedMotion() ? 'reduced' : 'full')
  } catch {}
  updateMotionControl()
  schedule()
})
document.addEventListener('farq:type-edit', invalidateScene)
document.fonts?.ready.then(invalidateScene)
if ('ResizeObserver' in window) {
  const sizeObserver = new ResizeObserver(invalidateScene)
  sizeObserver.observe(stage)
  for (const { section } of navigation) sizeObserver.observe(section)
  sizeObserver.observe(document.querySelector('.theatre'))
}

function nextEndingWord() {
  endingWords[wordIndex].classList.remove('word-current')
  wordIndex = (wordIndex + 1) % endingWords.length
  endingWords[wordIndex].classList.add('word-current')
  endingTimer = setTimeout(wordIndex === 0 ? revealWork : nextEndingWord, wordIndex === 0 ? 1250 : 940)
}

function startEnding() {
  pageContent.forEach(element => { element.inert = true })
  endingTitle.focus({ preventScroll: true })
  endingTimer = setTimeout(nextEndingWord, 1550)
}

function resetEnding() {
  clearTimeout(endingTimer)
  ending.classList.remove('ending-exit')
  endingWords[wordIndex].classList.remove('word-current')
  wordIndex = 0
  endingWords[wordIndex].classList.add('word-current')
  pageContent.forEach(element => { element.inert = false })
}

function revealWork() {
  if (location.hash !== '#understand' || ending.classList.contains('ending-exit')) return
  clearTimeout(endingTimer)
  work.scrollIntoView({ behavior: 'instant' })
  if (reducedMotion()) {
    location.replace('#work')
    return
  }
  ending.classList.add('ending-exit')
  endingTimer = setTimeout(() => location.replace('#work'), 760)
}

endingContinue.addEventListener('click', event => {
  event.preventDefault()
  revealWork()
})
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && location.hash === '#understand') revealWork()
})
window.addEventListener('hashchange', event => {
  const previous = new URL(event.oldURL).hash
  if (previous === '#understand') resetEnding()
  if (location.hash === '#404') {
    document.querySelector('#dead-end-title').focus({ preventScroll: true })
  } else if (location.hash === '#understand') {
    startEnding()
  } else if (previous === '#understand' && location.hash === '#work') {
    work.querySelector('h2').focus({ preventScroll: true })
  } else if (['#404', '#understand'].includes(previous) && location.hash === '#whole') {
    document.querySelector('#whole-title').focus({ preventScroll: true })
  }
  schedule()
})
if (location.hash === '#understand') startEnding()
schedule()

const credits = document.querySelector('.site-credits')
const creditsToggle = credits.querySelector('summary')
let hoveredCredits = false
credits.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse' && !credits.open) {
    hoveredCredits = true
    credits.open = true
  }
})
credits.addEventListener('pointerleave', () => {
  if (hoveredCredits && !credits.matches(':focus-within')) credits.open = false
  hoveredCredits = false
})
creditsToggle.addEventListener('click', event => {
  if (!hoveredCredits) return
  event.preventDefault()
  hoveredCredits = false
})
credits.addEventListener('keydown', event => {
  if (event.key === 'Escape' && credits.open) {
    hoveredCredits = false
    credits.open = false
    creditsToggle.focus()
  }
})

const revealSections = [...document.querySelectorAll('.work-card, .desk-links a')]
if ('IntersectionObserver' in window) {
  const appears = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      appears.unobserve(entry.target)
      if (reducedMotion()) continue
      entry.target.animate([
        { opacity: .65, transform: 'translateY(9px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 440, easing: 'cubic-bezier(.2,.8,.3,1)' })
    }
  }, { threshold: .15 })
  revealSections.forEach(section => appears.observe(section))
}
