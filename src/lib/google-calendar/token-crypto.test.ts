/**
 * Tests déterministes du chiffrement des tokens OAuth Google — nécessite
 * ADMIN_SECRET (voir .env.local en local). Vérifie : round-trip correct,
 * jamais de texte en clair dans la valeur stockée, IV différent à chaque
 * appel (jamais le même ciphertext deux fois pour la même entrée), échec
 * propre sur un format invalide.
 *
 *   npx tsx --env-file=.env.local src/lib/google-calendar/token-crypto.test.ts
 */
import { encryptToken, decryptToken } from './token-crypto'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++
    console.log(`PASS — ${name}`)
  } else {
    failed++
    console.log(`FAIL — ${name}${detail ? ' :: ' + detail : ''}`)
  }
}

const SAMPLE_TOKEN = '1//0gFakeRefreshTokenValueForTestingPurposesOnly-NotARealGoogleToken'

check('round-trip : déchiffrement redonne exactement le texte d\'origine', decryptToken(encryptToken(SAMPLE_TOKEN)) === SAMPLE_TOKEN)
check('la valeur chiffrée ne contient jamais le token en clair', !encryptToken(SAMPLE_TOKEN).includes(SAMPLE_TOKEN))
check('deux chiffrements du même texte produisent des valeurs différentes (IV aléatoire, jamais réutilisé)', encryptToken(SAMPLE_TOKEN) !== encryptToken(SAMPLE_TOKEN))
check('format stocké : exactement 3 segments séparés par ":" (iv:authTag:ciphertext)', encryptToken(SAMPLE_TOKEN).split(':').length === 3)
check('déchiffrement d\'une valeur corrompue échoue proprement (jamais un texte en clair erroné silencieux)', (() => {
  try {
    decryptToken('valeur-invalide-sans-le-bon-format')
    return false
  } catch {
    return true
  }
})())
check('déchiffrement avec un authTag altéré échoue (détection d\'intégrité GCM)', (() => {
  const encrypted = encryptToken(SAMPLE_TOKEN)
  const [iv, authTag, ciphertext] = encrypted.split(':')
  const tamperedAuthTag = Buffer.from(authTag, 'base64')
  tamperedAuthTag[0] ^= 0xff
  const tampered = `${iv}:${tamperedAuthTag.toString('base64')}:${ciphertext}`
  try {
    decryptToken(tampered)
    return false
  } catch {
    return true
  }
})())

console.log(`\n=== ${passed}/${passed + failed} tests réussis ===`)
if (failed > 0) process.exit(1)
