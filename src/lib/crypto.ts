const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const VAULT_ITERATIONS = 210_000
export const VERIFIER_TEXT = 'gamma:vault:v1'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return bytesToBase64(bytes)
}

export async function deriveVaultKey(pin: string, saltBase64: string, iterations = VAULT_ITERATIONS): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptText(key: CryptoKey, text: string, aad: string): Promise<string> {
  const iv = new Uint8Array(12)
  crypto.getRandomValues(iv)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(aad) },
    key,
    encoder.encode(text),
  )
  return `${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipher))}`
}

async function decryptText(key: CryptoKey, blob: string, aad: string): Promise<string> {
  const [ivPart, cipherPart] = blob.split(':')
  if (!ivPart || !cipherPart) throw new Error('Malformed encrypted payload.')
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivPart), additionalData: encoder.encode(aad) },
    key,
    base64ToBytes(cipherPart),
  )
  return decoder.decode(plain)
}

export function makeVerifier(key: CryptoKey, userId: string) {
  return encryptText(key, VERIFIER_TEXT, `gamma:verifier:${userId}`)
}

export async function checkVerifier(key: CryptoKey, verifier: string, userId: string) {
  try {
    return (await decryptText(key, verifier, `gamma:verifier:${userId}`)) === VERIFIER_TEXT
  } catch {
    return false
  }
}

export function encryptCredential(key: CryptoKey, userId: string, payload: unknown) {
  return encryptText(key, JSON.stringify(payload), `gamma:credential:${userId}`)
}

export function decryptCredential<T>(key: CryptoKey, userId: string, blob: string): Promise<T> {
  return decryptText(key, blob, `gamma:credential:${userId}`).then((value) => JSON.parse(value) as T)
}

export function pinStrength(pin: string) {
  if (pin.length >= 16) return 3
  if (pin.length >= 10) return 2
  if (pin.length >= 6) return 1
  return 0
}
