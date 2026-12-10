import { useEffect, useState } from 'react'
import { uploadData, getUrl, remove } from 'aws-amplify/storage'
import './amplify'

// Uploaded photos live in S3 and the watch row stores their path.
// Pasted URLs (https://…) are stored as-is.
export const isStoragePath = image =>
  typeof image === 'string' && image.startsWith('watch-photos/')

// Accepts a data URI (what compressImage returns) or a Blob.
export async function uploadPhoto(watchId, image) {
  const blob = typeof image === 'string' ? await (await fetch(image)).blob() : image
  const { path } = await uploadData({
    path: ({ identityId }) => `watch-photos/${identityId}/${watchId}-${Date.now()}.jpg`,
    data: blob,
    options: { contentType: blob.type || 'image/jpeg' },
  }).result
  return path
}

export async function removePhoto(image) {
  if (!isStoragePath(image)) return
  try { await remove({ path: image }) } catch { /* best effort: an orphaned file costs fractions of a cent */ }
}

// S3 files are private, so we display them through short-lived signed URLs.
const urlCache = new Map() // path -> { url, expires }

export async function resolvePhotoUrl(image) {
  if (!image) return ''
  if (!isStoragePath(image)) return image
  const hit = urlCache.get(image)
  if (hit && hit.expires > Date.now() + 60_000) return hit.url
  const { url, expiresAt } = await getUrl({ path: image, options: { expiresIn: 3600 } })
  const entry = { url: url.toString(), expires: expiresAt.getTime() }
  urlCache.set(image, entry)
  return entry.url
}

// Returns a displayable src for a watch image: pasted URLs as-is, S3 paths as a
// signed URL once it resolves ('' until then).
export function usePhotoUrl(image) {
  const [resolved, setResolved] = useState({ path: null, url: '' })
  useEffect(() => {
    if (!isStoragePath(image)) return
    let cancelled = false
    resolvePhotoUrl(image)
      .then(url => { if (!cancelled) setResolved({ path: image, url }) })
      .catch(() => { if (!cancelled) setResolved({ path: image, url: '' }) })
    return () => { cancelled = true }
  }, [image])
  if (!isStoragePath(image)) return image || ''
  return resolved.path === image ? resolved.url : ''
}
