// node scripts/check-search.mjs
import assert from "node:assert/strict";
import { searchProducts } from "../src/lib/search.ts";

const base = { brandSlug: "anua", categorySlug: "hidratantes", shortDescription: "", ingredients: "", skinTypes: [] };
const products = [
  { ...base, slug: "sun", name: "Relief Sun Protector Solar", brandSlug: "beauty-of-joseon", categorySlug: "proteccion-solar", skinTypes: ["Todo tipo de piel"] },
  { ...base, slug: "serum", name: "Sérum PDRN", skinTypes: ["Seca"] },
];
const find = (q) => searchProducts(products, q).map((p) => p.slug);

assert.deepEqual(find(""), ["sun", "serum"]);
assert.deepEqual(find("serum"), ["serum"]); // sin tilde
assert.deepEqual(find("bloqueador"), ["sun"]); // sinónimo
assert.deepEqual(find("protcetor"), ["sun"]); // error de tecleo
assert.deepEqual(find("beauty of joseon"), ["sun"]); // marca
assert.deepEqual(find("piel grasa"), ["sun"]); // "todo tipo de piel" incluye grasa
assert.deepEqual(find("solar anua"), []); // deben coincidir todas las palabras
console.log("search ok");
