import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { recipes } from "@/db/schema";

const decode = (row: typeof recipes.$inferSelect) => ({ ...row, ingredients: JSON.parse(row.ingredients), steps: JSON.parse(row.steps) });

export async function GET() {
  try {
    const rows = await getDb().select().from(recipes).orderBy(desc(recipes.createdAt));
    return Response.json({ recipes: rows.map(decode) });
  } catch (error) { console.error("recipes.get", error); return Response.json({ error: "A recepttár most nem érhető el." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    if (!String(body.name ?? "").trim()) return Response.json({ error: "A recept neve kötelező." }, { status: 400 });
    const row = { id: String(body.id || crypto.randomUUID()), name: String(body.name), description: String(body.description ?? ""), category: String(body.category ?? "Egyéb"), prepTime: Math.max(1, Number(body.prepTime) || 1), servings: Math.max(1, Number(body.servings) || 1), image: String(body.image ?? ""), ingredients: JSON.stringify(body.ingredients ?? []), steps: JSON.stringify(body.steps ?? []), notes: String(body.notes ?? ""), source: String(body.source ?? ""), favorite: Boolean(body.favorite), createdAt: new Date() };
    await getDb().insert(recipes).values(row).onConflictDoNothing();
    return Response.json({ recipe: decode(row as typeof recipes.$inferSelect) }, { status: 201 });
  } catch (error) { console.error("recipes.post", error); return Response.json({ error: "A recept mentése nem sikerült." }, { status: 500 }); }
}
