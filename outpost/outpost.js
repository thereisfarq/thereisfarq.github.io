const sample = document.querySelector('#sample-text')
const face = document.querySelector('#sample-face')
const size = document.querySelector('#sample-size')
const count = document.querySelector('#sample-count')
const preview = document.querySelector('#sample-preview')

function updateSample() {
  preview.textContent = sample.value
  preview.style.fontFamily = `"${face.value}", sans-serif`
  preview.style.fontSize = size.value + 'px'
  count.textContent = size.value + ' px'
}

for (const control of [sample, face, size]) control.addEventListener('input', updateSample)

window.addEventListener('message', event => {
  if (window === parent || event.source !== parent || event.data !== 'farq:measure-outpost') return
  const boxes = [...document.querySelectorAll('[data-portal]')].map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return {
      name: element.dataset.portal, x, y, width, height,
      text: element.querySelector('h1')?.textContent || element.innerText.trim().replace(/\s*\n\s*/g, ' · '),
      size: parseFloat(getComputedStyle(element.querySelector('h1') || element).fontSize),
    }
  })
  parent.postMessage({ type: 'farq:outpost-layout', boxes }, '*')
})

const grid = document.querySelector('#toggle-grid')
grid.addEventListener('click', () => {
  const visible = document.body.classList.toggle('grid-off') === false
  grid.setAttribute('aria-pressed', String(visible))
})
document.querySelector('#open-type').addEventListener('click', () => {
  document.querySelector('#type-tool').open = true
})
