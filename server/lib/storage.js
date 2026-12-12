import fs from 'node:fs/promises'
import path from 'node:path'
import { UPLOADS_DIR } from '../db.js'

/**
 * File storage abstraction.
 *
 * - Locally (and on any platform with a disk) encrypted PDF bytes live in
 *   `.data/uploads`.
 * - On Vercel we send the *encrypted* bytes to Vercel Blob and store the blob
 *   URL in `pdfs.stored_name`. Only AES-GCM ciphertext ever leaves the server,
 *   and the URL is an unguessable UUID, so a public blob is still useless
 *   without the server-side file key.
 */
const BLOB_TOKEN = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim()

export const usesBlobStorage = Boolean(BLOB_TOKEN)

const isRemote = (value) => /^https?:\/\//i.test(String(value || ''))

/** Writes encrypted bytes and returns the token to persist in `stored_name`. */
export async function writeStoredFile(name, data) {
  if (usesBlobStorage) {
    const { put } = await import('@vercel/blob')
    const blob = await put(`gamma/${name}`, data, {
      access: 'public',
      token: BLOB_TOKEN,
      addRandomSuffix: false,
      contentType: 'application/octet-stream',
    })
    return blob.url
  }
  await fs.mkdir(UPLOADS_DIR, { recursive: true })
  await fs.writeFile(path.join(UPLOADS_DIR, name), data, { mode: 0o600 })
  return name
}

/** Reads the encrypted bytes back for decryption and streaming. */
export async function readStoredFile(storedName) {
  if (isRemote(storedName)) {
    const response = await fetch(storedName, { cache: 'no-store' })
    if (!response.ok) throw new Error(`Blob download failed (${response.status}).`)
    return Buffer.from(await response.arrayBuffer())
  }
  return fs.readFile(path.join(UPLOADS_DIR, storedName))
}

/** Best-effort removal used on delete, account wipe and failed uploads. */
export async function deleteStoredFile(storedName) {
  if (!storedName) return
  try {
    if (isRemote(storedName)) {
      const { del } = await import('@vercel/blob')
      await del(storedName, { token: BLOB_TOKEN })
      return
    }
    await fs.unlink(path.join(UPLOADS_DIR, storedName))
  } catch {
    /* already gone */
  }
}
