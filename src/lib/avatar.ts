/**
 * Avatar handling: crop to a square, resize to 256 px and store a compressed
 * data URL. Keeping the image small matters because the whole ledger lives in
 * localStorage.
 */

const MAX_SOURCE_BYTES = 4 * 1024 * 1024
const TARGET_SIZE = 256

export async function fileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file (PNG, JPG or WebP).')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('That image is larger than 4 MB. Choose a smaller one.')
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = TARGET_SIZE
    canvas.height = TARGET_SIZE
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser could not process the image.')

    const scale = Math.max(TARGET_SIZE / image.width, TARGET_SIZE / image.height)
    const width = image.width * scale
    const height = image.height * scale
    context.drawImage(image, (TARGET_SIZE - width) / 2, (TARGET_SIZE - height) / 2, width, height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('That image could not be read.'))
    image.src = src
  })
}
