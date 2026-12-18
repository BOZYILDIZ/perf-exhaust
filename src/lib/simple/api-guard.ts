import 'server-only'
import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { isDbConfigured } from '@/lib/db'

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === req.nextUrl.host
  } catch {
    return false
  }
}

/** Même garde que les autres routes admin : session, origine (anti-CSRF) pour les écritures, base configurée. Renvoie une réponse d'erreur, ou null si tout va bien. */
export async function guardAdmin(req: NextRequest, opts: { write: boolean }): Promise<NextResponse | null> {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  if (opts.write && !sameOrigin(req)) return NextResponse.json({ error: 'Origine invalide' }, { status: 403 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'Base de données non configurée (DATABASE_URL).' }, { status: 503 })
  return null
}
