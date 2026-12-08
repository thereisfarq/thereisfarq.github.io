window.addEventListener('message', async event => {
  if (window === parent || event.source !== parent || event.data !== 'farq:measure-outpost') return
  await document.fonts?.ready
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
