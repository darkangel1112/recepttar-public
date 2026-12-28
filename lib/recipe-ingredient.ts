export type ParsedIngredient = { amount: string; unit: string; name: string };

const units = [
  "evőkanálnyi", "evőkanál", "evokanál", "teáskanálnyi", "teáskanál", "teaskanal",
  "mokkáskanál", "mokkaskanal", "kávéskanál", "kaveskanal", "dekagramm", "kilogramm",
  "milliliter", "centiliter", "deciliter", "kiló", "gramm", "gerezd", "csomag", "csipet",
  "bögre", "bogre", "csésze", "csesze", "pohár", "pohar", "üveg", "uveg", "doboz",
  "szelet", "darab", "adag", "csomó", "kocka", "levél", "szem", "fej", "szál", "szal",
  "ág", "ag", "csokor", "marék", "marek", "kiskanál", "kiskanal", "nagykanál", "nagykanal",
  "kanál", "kanal", "ek", "tk", "mk", "kk", "kg", "dkg", "mg", "ml", "dl", "cl", "db", "l", "g",
].sort((a, b) => b.length - a.length);
const unitPattern = units.join("|");
const quantityPattern = String.raw`(?:\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|\s*[–—-]\s*\d+(?:[.,]\d+)?|\s*\/\s*\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞]|egy|két|kettő|három|négy|öt|hat|hét|nyolc|kilenc|tíz|fél|negyed|háromnegyed|másfél)`;
const qualifierPattern = "csapott|púpozott|púpos|lapos|hegyes|közepes|nagy|kis|kicsi|apró";

export function parseRecipeIngredient(value: string): ParsedIngredient {
  const name = value.replace(/\s+/g, " ").trim().replace(/^[•·*-]\s*/, "")
    // Some sites write "0 ízlés szerint Só" when there is no amount.
    .replace(/^0(?:[.,]0+)?\s+(?=\D)/, "");
  if (!name) return { amount: "", unit: "", name: "" };

  const measured = name.match(new RegExp(
    `^(${quantityPattern})(?:\\s+(${qualifierPattern}))?\\s+(${unitPattern})\\b\\s+(.+)$`,
    "i",
  ));
  if (measured) {
    return {
      amount: [measured[1], measured[2]].filter(Boolean).join(" "),
      unit: measured[3],
      name: measured[4].trim(),
    };
  }

  const amountOnly = name.match(new RegExp(`^(${quantityPattern})\\s+(.+)$`, "i"));
  if (amountOnly && !new RegExp(`^(?:${unitPattern})\\b$`, "i").test(amountOnly[2].trim())) {
    return { amount: amountOnly[1], unit: "", name: amountOnly[2].trim() };
  }
  return { amount: "", unit: "", name };
}
