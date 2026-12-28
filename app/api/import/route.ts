import { parseRecipeIngredient, type ParsedIngredient } from "@/lib/recipe-ingredient";

type JsonRecipe = Record<string, unknown>;

function findRecipe(value: unknown, depth = 0): JsonRecipe | null {
  if (depth > 12 || !value) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const match = findRecipe(item, depth + 1);
      if (match) return match;
    }
    return null;
  }
  if (typeof value !== "object") return null;

  const object = value as JsonRecipe;
  const types = Array.isArray(object["@type"]) ? object["@type"] : [object["@type"]];
  if (types.some((type) => String(type ?? "").split(/[\/#]/).pop()?.toLowerCase() === "recipe")) {
    return object;
  }
  for (const key of ["@graph", "mainEntity", "itemListElement", "hasPart"]) {
    const match = findRecipe(object[key], depth + 1);
    if (match) return match;
  }
  return null;
}

function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith("#x")) return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    return named[code.toLowerCase()] ?? entity;
  });
}

function cleanText(value: unknown): string {
  return decodeEntities(String(value ?? "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function firstText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return cleanText(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = firstText(item);
      if (text) return text;
    }
  } else if (value && typeof value === "object") {
    const object = value as JsonRecipe;
    return firstText(object.name ?? object.text ?? object.value);
  }
  return "";
}

function readAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of tag.matchAll(/\s([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    attributes[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attributes;
}

function metadata(html: string, names: string[]): string {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = readAttributes(match[0]);
    const key = (attributes.property || attributes.name || attributes.itemprop || "").toLowerCase();
    if (wanted.has(key) && attributes.content) return cleanText(attributes.content);
  }
  return "";
}

function imageCandidates(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(imageCandidates);
  if (!value || typeof value !== "object") return [];

  const object = value as JsonRecipe;
  const direct = [object.url, object.contentUrl, object.thumbnailUrl].filter(
    (item): item is string => typeof item === "string",
  );
  return [...direct, ...imageCandidates(object.image)];
}

function imageFromMarkup(html: string, pageUrl: string, recipeName: string): string {
  const normalizedName = recipeName.toLowerCase();
  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const attributes = readAttributes(match[0]);
    const context = [attributes.itemprop, attributes.class, attributes.alt].join(" ").toLowerCase();
    const matchesRecipe =
      context.split(/\s+/).includes("image") ||
      /recipe|recept|dish|étel|etel|food|hero|main/i.test(context) ||
      (normalizedName.length > 3 && attributes.alt?.toLowerCase().includes(normalizedName));
    if (!matchesRecipe) continue;

    const srcSet = attributes.srcset || attributes["data-srcset"] || "";
    const src = attributes.src || attributes["data-src"] || attributes["data-lazy-src"] ||
      attributes["data-original"] || srcSet.split(",").at(-1)?.trim().split(/\s+/)[0] || "";
    if (!src) continue;
    try {
      const image = new URL(src, pageUrl);
      if (image.protocol === "https:" || image.protocol === "http:") return image.toString();
    } catch {
      // Continue when a marked recipe image has an invalid URL.
    }
  }
  return "";
}

function resolveImage(value: unknown, html: string, pageUrl: string, recipeName: string): string {
  const candidates = [
    ...imageCandidates(value),
    metadata(html, ["og:image:secure_url", "og:image", "twitter:image", "twitter:image:src", "image"]),
  ];
  for (const candidate of candidates) {
    try {
      const image = new URL(decodeEntities(candidate), pageUrl);
      if (image.protocol === "https:" || image.protocol === "http:") return image.toString();
    } catch {
      // Skip invalid or non-web image sources and try the next candidate.
    }
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attributes = readAttributes(match[0]);
    if (attributes.rel?.toLowerCase().split(/\s+/).includes("image_src") && attributes.href) {
      try {
        const image = new URL(attributes.href, pageUrl);
        if (image.protocol === "https:" || image.protocol === "http:") return image.toString();
      } catch {
        // Continue when a page has a malformed image_src link.
      }
    }
  }
  return imageFromMarkup(html, pageUrl, recipeName);
}

function instructionLines(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") {
    const text = cleanText(value);
    return text ? [text] : [];
  }
  if (Array.isArray(value)) return value.flatMap(instructionLines);
  if (!value || typeof value !== "object") return [];

  const object = value as JsonRecipe;
  const text = firstText(object.text ?? object.name);
  if (text && !object.itemListElement && !object.steps) return [text];
  return instructionLines(object.itemListElement ?? object.steps ?? object.text ?? object.name);
}

function ingredientValues(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(ingredientValues);
  if (value === null || value === undefined) return [];
  if (typeof value !== "object") return [value];

  const object = value as JsonRecipe;
  const isIngredientObject = ["name", "text", "value", "amount", "quantity", "unit", "unitText"]
    .some((key) => object[key] !== undefined);
  if (isIngredientObject) return [object];

  const entries = Object.entries(object);
  const numbered = entries
    .filter(([key]) => /^\d+$/.test(key))
    .sort(([left], [right]) => Number(left) - Number(right));
  return (numbered.length ? numbered : entries).flatMap(([, item]) => ingredientValues(item));
}

function ingredientLines(value: unknown): ParsedIngredient[] {
  return ingredientValues(value).map((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const object = item as JsonRecipe;
      const name = firstText(object.name ?? object.text ?? object.value);
      const amount = firstText(object.amount ?? object.quantity);
      const unit = firstText(object.unit ?? object.unitText);
      if (name && (amount || unit)) {
        if (amount && !unit) {
          const parsed = parseRecipeIngredient(`${amount} ${name}`);
          if (parsed.amount) return parsed;
        }
        return { amount, unit, name };
      }
      return parseRecipeIngredient(name || firstText(item));
    }
    return parseRecipeIngredient(firstText(item));
  }).filter((item) => item.name);
}

function minutes(value: unknown): number {
  const input = String(value ?? "").trim();
  const iso = input.match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (iso && iso.slice(1).some(Boolean)) {
    const days = Number(iso[1] || 0);
    const hours = Number(iso[2] || 0);
    const mins = Number(iso[3] || 0);
    const seconds = Number(iso[4] || 0);
    return Math.max(1, Math.round(days * 1440 + hours * 60 + mins + seconds / 60));
  }

  const hours = input.match(/(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|óra|ór[aá]k?)/i);
  const mins = input.match(/(\d+(?:[.,]\d+)?)\s*(?:minutes?|mins?|perc|percek?)/i);
  if (hours || mins) {
    const hourValue = Number((hours?.[1] ?? "0").replace(",", "."));
    const minuteValue = Number((mins?.[1] ?? "0").replace(",", "."));
    return Math.max(1, Math.round(hourValue * 60 + minuteValue));
  }
  return 30;
}

function servings(value: unknown): number {
  const match = firstText(value).match(/\d+(?:[.,]\d+)?/);
  const amount = match ? Number(match[0].replace(",", ".")) : 4;
  return Number.isFinite(amount) && amount > 0 ? Math.max(1, Math.round(amount)) : 4;
}

export async function POST(request: Request) {
  try {
    const { url } = await request.json() as { url?: string };
    const parsed = new URL(String(url));
    if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error("bad url");
    }

    const response = await fetch(parsed.toString(), {
      headers: { "User-Agent": "ReceptTar/1.0" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const length = Number(response.headers.get("content-length") || 0);
    if (length > 5_000_000) throw new Error("page too large");
    const html = await response.text();
    if (html.length > 5_000_000) throw new Error("page too large");

    const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    let recipe: JsonRecipe | null = null;
    for (const script of scripts) {
      const source = script[1].replace(/^\s*<!--/, "").replace(/-->\s*$/, "").trim();
      try {
        recipe = findRecipe(JSON.parse(source));
      } catch {
        try {
          recipe = findRecipe(JSON.parse(decodeEntities(source)));
        } catch {
          recipe = null;
        }
      }
      if (recipe) break;
    }
    if (!recipe) {
      return Response.json(
        { error: "Ezen az oldalon nem találtam szabványos receptadatokat. A receptet kézzel továbbra is felveheted." },
        { status: 422 },
      );
    }

    const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    const recipeUrl = response.url || parsed.toString();
    const ingredients = ingredientLines(recipe.recipeIngredient);
    const instructions = instructionLines(recipe.recipeInstructions);

    return Response.json({
      recipe: {
        name: firstText(recipe.name) || cleanText(title) || metadata(html, ["og:title"]) || "Importált recept",
        description: cleanText(recipe.description) || metadata(html, ["og:description", "description"]),
        category: firstText(recipe.recipeCategory) || "Egyéb",
        prepTime: minutes(recipe.totalTime || recipe.cookTime || recipe.prepTime),
        servings: servings(recipe.recipeYield),
        image: resolveImage(recipe.image, html, recipeUrl, firstText(recipe.name) || cleanText(title)),
        ingredients,
        steps: instructions,
        notes: firstText(recipe.recipeNotes ?? recipe.comment),
        source: recipeUrl,
        favorite: false,
      },
    });
  } catch (error) {
    console.error("recipe.import", error);
    return Response.json(
      { error: "Az oldal nem tölthető le vagy nem dolgozható fel. Próbálj másik receptlinket." },
      { status: 400 },
    );
  }
}
