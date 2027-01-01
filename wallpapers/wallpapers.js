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

function wallpaperCard({ name }) {
  const title = displayName(name.replace(imageExtension, '')) || name
  const url = './images' + collectionPath + '/' + encodeURIComponent(name)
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
  backLink.href = parent.length ? collectionLink(parent) : './'
  backLink.textContent = parent.length ? 'Back to ' + collectionTitle(parent) : 'All collections'
}

retry.addEventListener('click', loadWallpapers)
loadWallpapers()
