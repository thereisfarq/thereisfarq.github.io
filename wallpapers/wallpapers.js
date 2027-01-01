const imageDirectory = 'https://api.github.com/repos/thereisfarq/thereisfarq.github.io/contents/wallpapers/images'
const collection = new URLSearchParams(location.search).get('collection')
const isCollection = collection !== null
const collectionParts = collection ? collection.split('/') : []
const collectionPath = collectionParts.map(part => '/' + encodeURIComponent(part)).join('')
const imageExtension = /\.(?:avif|gif|jpe?g|png|webp)$/i
const grid = document.querySelector('.wallpaper-grid')
const folders = document.querySelector('.wallpaper-collections')
const pageTitle = document.querySelector('#wallpapers-title')
const backLink = document.querySelector('.wallpapers-back')
const viewer = document.querySelector('.wallpaper-viewer')
const viewerImage = viewer.querySelector('img')
const viewerDownload = viewer.querySelector('[download]')
const viewerClose = viewer.querySelector('button')
const gap = 10
const phi = (1 + Math.sqrt(5)) / 2
let scheduledLayout
let layoutWidth = 0
const status = document.querySelector('.wallpapers-status')
const retry = document.querySelector('.wallpapers-retry')
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

function displayName(name) {
  return name.replace(/[-_]+/g, ' ').trim() || name
}

function isImage(entry) {
  return entry.type === 'file' && imageExtension.test(entry.name)
}

function collectionTitle(parts) {
  const name = parts.at(-1)
  if (!name) return 'Studio Collection'
  return displayName(parts.length === 2 && parts[0] === 'Calendarium' ? name.replace(/^\d{2} /, '') : name)
}

function collectionLink(parts) {
  return '?collection=' + encodeURIComponent(parts.join('/'))
}

function folderTile(parts) {
  const item = document.createElement('li')
  const link = document.createElement('a')
  link.className = 'wallpaper-folder'
  link.href = collectionLink(parts)

  const icon = document.createElement('span')
  icon.className = 'wallpaper-folder-icon'
  icon.setAttribute('aria-hidden', 'true')
  const label = document.createElement('span')
  label.textContent = collectionTitle(parts)
  link.append(icon, label)
  item.append(link)
  return item
}

// Adapt Bento's weighted row packing. The weights choose each row's members;
// the real image ratios determine tile widths and heights without cropping.
function packRows(ratios, width) {
  if (!ratios.length || width <= 0) return []
  const baseline = Math.min(190, width / 4.2)
  const rows = [[]]
  let claimed = 0

  ratios.forEach((ratio, index) => {
    const weight = index === 0 ? phi * phi : ratio < .9 ? phi : ratio > 1.8 ? Math.sqrt(phi) : 1
    const claim = baseline * ratio * weight
    let row = rows.at(-1)
    if (row.length && claimed + gap + claim > width) {
      row = []
      rows.push(row)
      claimed = 0
    }
    claimed += (row.length ? gap : 0) + claim
    row.push(ratio)
  })

  const last = rows.at(-1)
  const previous = rows.at(-2)
  if (last.length === 1 && previous?.length > 2) last.unshift(previous.pop())
  return rows
}

function layoutGallery() {
  const width = grid.clientWidth
  layoutWidth = width
  if (!width) return
  const cards = [...grid.children]
  const ratios = cards.map(card => {
    const image = card.querySelector('img')
    return image?.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 4 / 3
  })
  let index = 0
  let top = 0
  for (const row of packRows(ratios, width)) {
    const available = width - gap * (row.length - 1)
    const height = available / row.reduce((total, ratio) => total + ratio, 0)
    let left = 0
    for (const ratio of row) {
      const card = cards[index++]
      const tileWidth = height * ratio
      Object.assign(card.style, {
        left: left + 'px', top: top + 'px', width: tileWidth + 'px', height: height + 'px',
      })
      left += tileWidth + gap
    }
    top += height + gap
  }
  grid.style.height = Math.max(0, top - gap) + 'px'
}

function scheduleGalleryLayout() {
  if (scheduledLayout) return
  scheduledLayout = requestAnimationFrame(() => {
    scheduledLayout = 0
    layoutGallery()
  })
}

function openWallpaper(event, url, name, title) {
  if (typeof viewer.showModal !== 'function' || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  viewer.setAttribute('aria-label', title)
  viewerImage.src = url
  viewerImage.alt = title
  viewerDownload.href = url
  viewerDownload.download = name
  viewerDownload.setAttribute('aria-label', 'Download ' + title)
  viewer.showModal()
}

function wallpaperCard({ name }) {
  const title = displayName(name.replace(imageExtension, '')) || name
  const url = './images' + collectionPath + '/' + encodeURIComponent(name)
  const card = document.createElement('li')
  card.className = 'wallpaper-card'

  const preview = document.createElement('a')
  preview.className = 'wallpaper-preview'
  preview.href = url
  preview.setAttribute('aria-label', 'View ' + title)
  preview.addEventListener('click', event => openWallpaper(event, url, name, title))
  const image = document.createElement('img')
  image.alt = ''
  image.loading = 'lazy'
  image.decoding = 'async'
  image.addEventListener('load', scheduleGalleryLayout, { once: true })
  image.addEventListener('error', () => {
    preview.textContent = 'Preview unavailable'
  }, { once: true })
  image.src = url
  preview.append(image)
  card.append(preview)
  return card
}

function showFolderList(entries) {
  const tiles = entries
    .filter(entry => entry.type === 'dir')
    .map(({ name }) => folderTile([...collectionParts, name]))
  if (!isCollection && entries.some(isImage)) tiles.push(folderTile([]))

  folders.replaceChildren(...tiles)
  folders.hidden = tiles.length === 0
  return tiles.length
}

function showGallery(entries) {
  const images = entries.filter(isImage)
  grid.replaceChildren(...images.map(wallpaperCard))
  grid.hidden = images.length === 0
  if (images.length) layoutGallery()
  return images.length
}

async function loadWallpapers() {
  const subject = isCollection ? 'wallpapers' : 'collections'
  status.textContent = 'Loading ' + subject + '…'
  retry.hidden = true

  if (collectionParts.some(part => !part || /\\/.test(part) || part === '.' || part === '..')) {
    status.textContent = 'Collection not found.'
    return
  }

  try {
    const response = await fetch(imageDirectory + collectionPath + '?ref=main', {
      signal: AbortSignal.timeout(10000),
    })
    if (response.status === 404 && isCollection) {
      status.textContent = 'Collection not found.'
      return
    }
    if (!response.ok) throw new Error('Wallpaper folder unavailable')
    const entries = await response.json()
    entries.sort((first, second) => byName.compare(first.name, second.name))
    const folderCount = showFolderList(entries)
    const imageCount = isCollection ? showGallery(entries) : 0
    status.textContent = folderCount || imageCount ? '' : 'No ' + subject + ' yet.'
  } catch {
    status.textContent = 'Couldn’t load ' + subject + '. Please try again.'
    retry.hidden = false
  }
}

if (isCollection) {
  pageTitle.textContent = collectionTitle(collectionParts)
  document.title = pageTitle.textContent + ' · Wallpapers · Farq Studio'
  const parent = collectionParts.slice(0, -1)
  backLink.hidden = false
  backLink.href = parent.length ? collectionLink(parent) : './'
  backLink.textContent = parent.length ? 'Back to ' + collectionTitle(parent) : 'All collections'
}

viewerClose.addEventListener('click', () => viewer.close())
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close()
})
if (window.ResizeObserver) {
  new ResizeObserver(() => {
    if (grid.clientWidth !== layoutWidth) scheduleGalleryLayout()
  }).observe(grid)
} else {
  window.addEventListener('resize', scheduleGalleryLayout)
}

retry.addEventListener('click', loadWallpapers)
loadWallpapers()
