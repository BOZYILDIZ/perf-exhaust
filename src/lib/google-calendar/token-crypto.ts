import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'

/**
 * Chiffrement au repos des tokens OAuth Google (refresh/access token) —
 * AES-256-GCM, IV aléatoire par valeur chiffrée. Jamais stockés en clair en
 * base (voir connection-repo.ts, seul point d'entrée qui appelle ce module).
 *
 * Volontairement SANS `import 'server-only'` (contrairement à
 * connection-repo.ts) : module pur (aucun accès DB/réseau), testable
 * directement via `tsx` — même convention que event-mapping.ts/quote-followup.ts.
 * La frontière serveur reste garantie par connection-repo.ts (lui bien
 * `'server-only'`), seul appelant réel de ce module, et par l'absence
 * d'ADMIN_SECRET dans tout bundle client.
 *
 * Clé dérivée de `ADMIN_SECRET` (déjà un secret Vercel à forte entropie,
 * utilisé ailleurs pour signer les sessions admin) via scrypt avec un sel
 * FIXE mais NON secret ("perfexhaust-google-calendar-token-v1" — sert
 * uniquement de séparateur de domaine, pas un secret en soi) : la clé de
 * chiffrement obtenue est cryptographiquement indépendante de la valeur
 * brute d'ADMIN_SECRET, tout en évitant d'exiger une variable Vercel
 * supplémentaire dédiée. Si ADMIN_SECRET est un jour changé, les tokens déjà
 * stockés deviennent indéchiffrables — acceptable : il suffit de reconnecter
 * Google Calendar (flux déjà prévu, voir /admin/settings § Google Calendar).
 */

const SALT = 'perfexhaust-google-calendar-token-v1'
const ALGO = 'aes-256-gcm'
const IV_LENGTH = 12

let cachedKey: Buffer | null = null

function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey
  const secret = process.env.ADMIN_SECRET
  if (!secret) {
    throw new Error('ADMIN_SECRET absente — impossible de dériver la clé de chiffrement des tokens Google Calendar.')
  }
  cachedKey = scryptSync(secret, SALT, 32)
  return cachedKey
}

/** Retourne `<iv>:<authTag>:<ciphertext>` (chacun en base64) — jamais le token en clair au-delà de cette fonction. */
export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGO, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`
}

export function decryptToken(encryptedValue: string): string {
  const key = getEncryptionKey()
  const parts = encryptedValue.split(':')
  if (parts.length !== 3) {
    throw new Error('Format de token chiffré invalide.')
  }
  const [ivB64, authTagB64, ciphertextB64] = parts
  const iv = Buffer.from(ivB64, 'base64')
  const authTag = Buffer.from(authTagB64, 'base64')
  const ciphertext = Buffer.from(ciphertextB64, 'base64')
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return decrypted.toString('utf8')
}
