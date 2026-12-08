const stage = document.querySelector('.stage')
const artwork = document.querySelector('.original-mark')
const frames = [...document.querySelectorAll('[data-beat]')]
const captions = frames.map(section => section.querySelector('.line'))
const discoveries = ['tusk', 'trunk', 'flank', 'tail', 'leg'].map(id => ({
  id,
  frame: frames.findIndex(section => section.id === id),
}))
const navigation = [...document.querySelectorAll('.bar nav a')]
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const touch = matchMedia('(pointer: coarse)')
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

function paint(time) {
  request = undefined
  const height = stage.clientHeight
  if (!height || location.hash === '#understand') { camera = undefined; return }
  const reading = stage.getBoundingClientRect().top + height / 2
  const boxes = frames.map(section => section.getBoundingClientRect())
  const centers = boxes.map(box => box.top + box.height / 2)
  const next = centers.findIndex(center => center >= reading)
  const right = next < 0 ? centers.length - 1 : next
  const left = Math.max(right - 1, 0)
  const span = centers[right] - centers[left]
  const contact = span > 0 ? clamp((reading - centers[left]) / span) : 0
  const target = left + contact
  const storyBottom = boxes[boxes.length - 1].bottom
  const visible = navigation.slice().reverse().find(link => {
    const section = document.getElementById(link.hash.slice(1))
    return section.getBoundingClientRect().top < innerHeight * .58 &&
      (link.hash !== '#story' || storyBottom > innerHeight * .58)
  })
  if (visible !== navSection) {
    navSection?.removeAttribute('aria-current')
    visible?.setAttribute('aria-current', 'location')
    navSection = visible
  }
  if (storyBottom < 0) { camera = undefined; return }
  camera ??= target
  const elapsed = Math.min(60, time - (lastTime ?? time - 16))
  lastTime = time
  if (reduce.matches) {
    camera = Math.round(target)
    captions.forEach(caption => {
      caption.style.removeProperty('--line-ink')
      caption.style.removeProperty('--line-travel')
    })
  } else {
    if (touch.matches) {
      camera = target
    } else {
      camera = Math.max(target - .18, Math.min(target + .18, camera))
      camera = mix(camera, target, 1 - Math.exp(-elapsed / 42))
      if (Math.abs(camera - target) > .001) schedule()
      else camera = target
    }
    captions.forEach((caption, i) => {
      const distance = (centers[i] - reading) / height
      caption.style.setProperty('--line-ink', ease(clamp(1 - Math.abs(distance) * 2.2)))
      caption.style.setProperty('--line-travel', `${Math.max(-30, Math.min(30, distance * 56))}px`)
    })
  }
  const back = Math.floor(camera)
  const forward = Math.min(shots.length - 1, back + 1)
  const progress = ease(camera - back)
  const [x, y, scale, binding, cast] = shots[back].map((value, i) => mix(value, shots[forward][i], progress))
  artwork.setAttribute('transform', `translate(310 310) scale(${scale}) translate(${-x} ${-y})`)
  stage.style.setProperty('--binding', binding)
  stage.style.setProperty('--cast', cast)
  const coverFigures = 1 - ease(clamp(camera / .56))
  for (const { id, frame } of discoveries) {
    const discovered = ease(clamp((camera - frame + .44) / .44))
    stage.style.setProperty('--figure-' + id, Math.max(coverFigures, discovered))
  }
  stage.style.setProperty('--story-focus', ease(clamp(camera)))
  stage.style.setProperty('--ending-focus', ease(clamp(camera - (shots.length - 2))))
  stage.style.setProperty('--scenery-x', `${(78.5 - x) / 6}px`)
  stage.style.setProperty('--scenery-y', `${(114 - y) / 7}px`)
  stage.style.setProperty('--scenery-scale', 1 + (scale - 2) * .038)
}

function schedule() {
  if (request === undefined) request = requestAnimationFrame(paint)
}

window.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', schedule)
window.visualViewport?.addEventListener('resize', schedule)
if (reduce.addEventListener) reduce.addEventListener('change', schedule)
else reduce.addListener(schedule)
document.addEventListener('farq:type-edit', schedule)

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
  if (reduce.matches) {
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

const revealSections = [...document.querySelectorAll('.work-card, .desk-links a')]
if (!reduce.matches && 'IntersectionObserver' in window) {
  const appears = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      appears.unobserve(entry.target)
      entry.target.animate([
        { opacity: .55, filter: 'blur(4px)', transform: 'translateY(9px)' },
        { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' },
      ], { duration: 440, easing: 'cubic-bezier(.2,.8,.3,1)' })
    }
  }, { threshold: .15 })
  revealSections.forEach(section => appears.observe(section))
}
