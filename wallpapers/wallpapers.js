const imageDirectory = 'https://api.github.com/repos/thereisfarq/thereisfarq.github.io/contents/wallpapers/images?ref=main'
const imageExtension = /\.(?:avif|gif|jpe?g|png|webp)$/i
const grid = document.querySelector('.wallpaper-grid')
const status = document.querySelector('.wallpapers-status')
const retry = document.querySelector('.wallpapers-retry')
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function wallpaperCard({ name }) {
  const title = name.replace(imageExtension, '').replace(/[-_]+/g, ' ').trim() || name
  const url = './images/' + encodeURIComponent(name)
  const card = document.createElement('li')
  card.className = 'wallpaper-card'

  const preview = document.createElement('a')
  preview.className = 'wallpaper-preview'
  preview.href = url
  preview.setAttribute('aria-label', 'View ' + title + ' at full size')
  const image = document.createElement('img')
  image.alt = ''
  image.loading = 'lazy'
  image.decoding = 'async'
  image.addEventListener('load', () => {
    const ratio = image.naturalWidth / image.naturalHeight
    // Keep extreme aspect ratios usable while the preview shows the entire image.
    if (Number.isFinite(ratio) && ratio > 0) {
      card.style.setProperty('--ratio', Math.min(3.2, Math.max(.45, ratio)))
    }
  }, { once: true })
  image.addEventListener('error', () => {
    preview.textContent = 'Preview unavailable'
  }, { once: true })
  image.src = url
  preview.append(image)

  const info = document.createElement('div')
  info.className = 'wallpaper-info'
  const heading = document.createElement('h2')
  heading.textContent = title
  const download = document.createElement('a')
  download.className = 'ink-link'
  download.href = url
  download.download = name
  download.textContent = 'Download'
  download.setAttribute('aria-label', 'Download ' + title)
  info.append(heading, download)
  card.append(preview, info)
  return card
}

async function loadWallpapers() {
  status.textContent = 'Loading wallpapers…'
  retry.hidden = true

  try {
    const response = await fetch(imageDirectory, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error('Wallpaper folder unavailable')
    const entries = await response.json()
    const images = entries
      .filter(entry => entry.type === 'file' && imageExtension.test(entry.name))
      .sort((first, second) => byName.compare(first.name, second.name))

    grid.replaceChildren(...images.map(wallpaperCard))
    grid.hidden = images.length === 0
    status.textContent = images.length ? '' : 'No wallpapers yet.'
  } catch {
    status.textContent = 'Wallpapers couldn’t load. Please try again.'
    retry.hidden = false
  }
}

retry.addEventListener('click', loadWallpapers)
loadWallpapers()
