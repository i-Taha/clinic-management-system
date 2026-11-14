const MIN_ALLERGEN_LENGTH = 3;

/** Lower-case, accent-free, letters and digits only, single spaces. Deliberately simple (G-12: no drug knowledge). */
export function NormalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** True when `needle` appears in `haystack` as whole words (both already normalized). */
export function ContainsPhrase(haystack: string, needle: string): boolean {
  if (needle === '') return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

/**
 * Allergy match by text only: the recorded allergen appears in the drug name as whole words, or the drug name
 * appears inside the allergen text. No drug classes, synonyms or cross-reactivity (G-12, BR-RX-08).
 */
export function AllergenMatchesDrug(allergen: string, drugName: string): boolean {
  const normalizedAllergen = NormalizeText(allergen);
  const normalizedDrug = NormalizeText(drugName);
  if (normalizedAllergen.length < MIN_ALLERGEN_LENGTH || normalizedDrug.length < MIN_ALLERGEN_LENGTH) return false;
  return ContainsPhrase(normalizedDrug, normalizedAllergen) || ContainsPhrase(normalizedAllergen, normalizedDrug);
}

export interface DrugRef {
  itemId?: string | null | undefined;
  drugName: string;
}

/** Same catalogue item when both have one; otherwise equal normalized names (BR-RX-06, assumption A25). */
export function IsSameDrug(a: DrugRef, b: DrugRef): boolean {
  if (a.itemId && b.itemId) return a.itemId === b.itemId;
  const nameA = NormalizeText(a.drugName);
  return nameA !== '' && nameA === NormalizeText(b.drugName);
}
