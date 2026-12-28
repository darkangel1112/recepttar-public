import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { recipes } from "@/db/schema";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try { const { id } = await context.params; const body = await request.json() as { favorite?: boolean }; await getDb().update(recipes).set({ favorite: Boolean(body.favorite) }).where(eq(recipes.id, id)); return Response.json({ ok: true }); }
  catch (error) { console.error("recipes.patch", error); return Response.json({ error: "A módosítás nem sikerült." }, { status: 500 }); }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json() as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    if (!name) return Response.json({ error: "A recept neve kötelező." }, { status: 400 });

    const update: Record<string, unknown> = {
      name,
      description: String(body.description ?? ""),
      category: String(body.category ?? "Egyéb"),
      prepTime: Math.max(1, Number(body.prepTime) || 1),
      servings: Math.max(1, Number(body.servings) || 1),
      image: String(body.image ?? ""),
      ingredients: JSON.stringify(Array.isArray(body.ingredients) ? body.ingredients : []),
      steps: JSON.stringify(Array.isArray(body.steps) ? body.steps : []),
      notes: String(body.notes ?? ""),
      source: String(body.source ?? ""),
    };
    if (typeof body.favorite === "boolean") update.favorite = body.favorite;

    await getDb().update(recipes).set(update as Partial<typeof recipes.$inferInsert>).where(eq(recipes.id, id));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("recipes.put", error);
    return Response.json({ error: "A recept módosítása nem sikerült." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const [removed] = await getDb().delete(recipes).where(eq(recipes.id, id)).returning({ image: recipes.image });
    if (!removed) return Response.json({ error: "Ez a recept már nincs meg." }, { status: 404 });

    // The uploaded photo goes too, unless another recipe still uses it.
    const prefix = "/api/images/";
    if (removed.image.startsWith(prefix)) {
      try {
        const shared = await getDb().select({ id: recipes.id }).from(recipes).where(eq(recipes.image, removed.image)).limit(1);
        if (!shared.length) await env.BUCKET.delete(decodeURIComponent(removed.image.slice(prefix.length)));
      } catch (error) { console.error("recipes.delete.image", error); }
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("recipes.delete", error);
    return Response.json({ error: "A recept törlése nem sikerült." }, { status: 500 });
  }
}
