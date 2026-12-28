const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"', shy: "",
  aacute: "á", Aacute: "Á", eacute: "é", Eacute: "É", iacute: "í", Iacute: "Í",
  oacute: "ó", Oacute: "Ó", ouml: "ö", Ouml: "Ö", odblac: "ő", Odblac: "Ő",
  uacute: "ú", Uacute: "Ú", uuml: "ü", Uuml: "Ü", udblac: "ű", Udblac: "Ű",
  otilde: "õ", Otilde: "Õ", ucirc: "û", Ucirc: "Û", ocirc: "ô", Ocirc: "Ô",
  agrave: "à", Agrave: "À", acirc: "â", Acirc: "Â", auml: "ä", Auml: "Ä",
  ccedil: "ç", Ccedil: "Ç", egrave: "è", Egrave: "È", ecirc: "ê", Ecirc: "Ê",
  icirc: "î", Icirc: "Î", ntilde: "ñ", Ntilde: "Ñ", szlig: "ß",
  ndash: "–", mdash: "—", hellip: "…", bull: "•", middot: "·", deg: "°", times: "×",
  lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", laquo: "«", raquo: "»",
  frac12: "½", frac14: "¼", frac34: "¾",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (entity, code: string) => {
    if (code.startsWith("#")) {
      const point = /^#x/i.test(code) ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    // Entity names are case-sensitive (&aacute; is not &Aacute;); only the basic ones are accepted in any case.
    if (Object.hasOwn(NAMED_ENTITIES, code)) return NAMED_ENTITIES[code];
    const lower = code.toLowerCase();
    return ["amp", "apos", "gt", "lt", "nbsp", "quot"].includes(lower) ? NAMED_ENTITIES[lower] : entity;
  });
}

/** Removes a trailing " | Site name", but only when it really names the site the page came from. */
export function stripSiteName(name: string, pageUrl: string, siteName = ""): string {
  const match = name.match(/^(.+?)\s+[|–—-]\s+([^|]+)$/);
  if (!match) return name;
  const simplify = (value: string) =>
    value.normalize("NFD").toLowerCase().replace(/[^a-z\d]/g, "");
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  const known = [host, host.split(".").slice(0, -1).join("."), siteName].map(simplify).filter(Boolean);
  return known.includes(simplify(match[2])) ? match[1].trim() : name;
}
