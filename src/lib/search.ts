import type { Product } from "@/lib/types";

// Búsqueda del catálogo (buscador móvil y /tienda): sin tildes, por varias palabras, con sinónimos
// y tolerancia a un error de tecleo.
// ponytail: recorre todo en el navegador; con miles de productos, pasar a FTS5 de SQLite.

const SYNONYMS: Record<string, string> = {
  bloqueador: "solar",
  sunscreen: "solar",
  limpiador: "limpi",
  jabon: "limpi",
  crema: "cream",
  ojeras: "ojos",
  tonico: "toner",
};
const STOPWORDS = new Set(["de", "para", "la", "el", "con", "y", "en", "piel"]);

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/-/g, " ");

// true si a y b difieren en máximo una letra cambiada, sobrante, faltante o dos vecinas invertidas.
function almost(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i) === b.slice(i + 1) ||
    a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

function matches(text: string, token: string): boolean {
  if (text.includes(token)) return true;
  const synonym = SYNONYMS[token];
  if (synonym && text.includes(synonym)) return true;
  // Se compara contra el inicio de cada palabra para que también perdone mientras se escribe.
  return (
    token.length >= 4 &&
    text.split(/\W+/).some((word) => almost(token, word) || almost(token, word.slice(0, token.length)))
  );
}

/** Productos que contienen todas las palabras, los más relevantes primero. Sin texto, devuelve todos. */
export function searchProducts(products: Product[], query: string): Product[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const tokens = words.filter((word) => !STOPWORDS.has(word));
  if (tokens.length === 0) return products;

  return products
    .map((product) => {
      const skin = product.skinTypes.join(" ");
      const fields: [string, number][] = [
        [normalize(product.name), 8],
        [normalize(`${product.brandSlug} ${product.categorySlug}`), 4],
        [normalize(/todo tipo/i.test(skin) ? `${skin} grasa seca mixta sensible madura normal` : skin), 2],
        [normalize(`${product.shortDescription} ${product.ingredients}`), 1],
      ];
      let score = 0;
      for (const token of tokens) {
        const hit = fields.find(([text]) => matches(text, token));
        if (!hit) return { product, score: 0 };
        score += hit[1];
      }
      return { product, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.product);
}
