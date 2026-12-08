window.addEventListener('message', async event => {
  if (window === parent || event.source !== parent || event.data !== 'farq:measure-desk') return
  await document.fonts?.ready
  const boxes = [...document.querySelectorAll('[data-portal]')].map(element => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return {
      name: element.dataset.portal, x, y, width, height,
      text: element.textContent.trim(),
      size: parseFloat(getComputedStyle(element).fontSize),
    }
  })
  parent.postMessage({ type: 'farq:desk-layout', boxes }, event.origin === 'null' ? '*' : event.origin)
})

const grid = document.querySelector('#toggle-grid')
grid.addEventListener('click', () => {
  const visible = document.body.classList.toggle('grid-off') === false
  grid.setAttribute('aria-pressed', String(visible))
})
