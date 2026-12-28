import { env } from "cloudflare:workers";
export async function POST(request: Request) {
  try { const form = await request.formData(); const file = form.get("image"); if (!(file instanceof File) || !file.type.startsWith("image/") || file.size > 6_000_000) return Response.json({ error: "Legfeljebb 6 MB-os képfájlt válassz." }, { status: 400 }); const key = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`; await env.BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type } }); return Response.json({ url: `/api/images/${encodeURIComponent(key)}` }); }
  catch (error) { console.error("image.upload", error); return Response.json({ error: "A kép feltöltése nem sikerült." }, { status: 500 }); }
}
