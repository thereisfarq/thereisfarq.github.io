(() => {
  const rulers = [...document.querySelectorAll('.type-ruler')]
  if (!rulers.length) return
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return
  let frame

  function measure() {
    frame = undefined
    for (const ruler of rulers) {
      const sample = ruler.querySelector('.metric-example')
      const style = getComputedStyle(sample)
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const baseline = sample.querySelector('i').getBoundingClientRect().top - ruler.getBoundingClientRect().top
      const dimensions = {
        cap: context.measureText('H').actualBoundingBoxAscent,
        x: context.measureText('x').actualBoundingBoxAscent,
        baseline: 0,
      }
      for (const guide of ruler.querySelectorAll('.metric-line')) {
        const amount = dimensions[guide.dataset.metric]
        if (!Number.isFinite(amount)) continue
        guide.style.setProperty('--ruler-y', `${baseline - amount}px`)
        const output = ruler.querySelector(`.metric-legend [data-metric="${guide.dataset.metric}"] output`)
        if (output) output.textContent = `${Math.round(amount * 10) / 10} px`
      }
      ruler.classList.add('is-measured')
    }
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(measure)
  }

  document.fonts?.ready.then(schedule)
  window.addEventListener('resize', schedule)
  document.addEventListener('farq:type-edit', schedule)
  schedule()
})()
