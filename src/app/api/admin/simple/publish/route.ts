import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guardAdmin } from "@/lib/simple/api-guard";
import { getDb } from "@/lib/db";

const schema = z.object({
  kind: z.enum(["project", "service", "faq"]),
  id: z.string().min(1),
  published: z.boolean(),
});

/**
 * Interrupteur « en ligne / masqué » de la section Plus — ne change QUE le
 * statut (le contenu se modifie toujours dans les formulaires existants),
 * puis rafraîchit les pages publiques concernées, comme les routes PUT.
 */
export async function POST(req: NextRequest) {
  try {
    const denied = await guardAdmin(req, { write: true });
    if (denied) return denied;
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });
    const { kind, id, published } = parsed.data;
    const status = published ? "published" : "draft";
    const db = getDb();

    if (kind === "project") {
      const current = await db.project.findUnique({ where: { id }, select: { slug: true, publishedAt: true } });
      if (!current) return NextResponse.json({ error: "Réalisation introuvable" }, { status: 404 });
      await db.project.update({ where: { id }, data: { status, publishedAt: published ? current.publishedAt ?? new Date() : null } });
      for (const p of ["/realisations", `/realisations/${current.slug}`, "/", "/sitemap.xml"]) revalidatePath(p);
    } else if (kind === "service") {
      await db.service.update({ where: { id }, data: { status } });
      revalidatePath("/services");
      revalidatePath("/");
    } else {
      await db.fAQItem.update({ where: { id }, data: { status } });
      revalidatePath("/");
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[API/admin/simple/publish]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
