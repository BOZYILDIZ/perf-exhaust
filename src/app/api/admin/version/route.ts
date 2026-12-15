import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Version actuellement en ligne — volontairement publique et sans donnée sensible (un identifiant de commit tronqué). */
export function GET() {
  return NextResponse.json({ version: process.env.APP_VERSION ?? "dev" }, { headers: { "Cache-Control": "no-store" } });
}
