import { Symptom, type SymptomDoc } from '../models/symptom.js';

function longest(words: string[]): string {
  return words.reduce((acc, w) => (w.length > acc.length ? w : acc), '');
}

/** Rule-based keyword triage ported from the website mock — guidance, never a diagnosis. */
export async function suggestSpeciality(text: string) {
  const q = text.toLowerCase().trim();
  if (!q) return { specialityId: null, emergency: false, matchedKeywords: [] };

  const symptoms: SymptomDoc[] = await Symptom.find().lean();
  const matches = symptoms
    .map((symptom) => {
      const keywords = [...(symptom.keywords_en ?? []), ...(symptom.keywords_bn ?? [])].map((k) => k.toLowerCase());
      const matched = keywords.filter((k) => q.includes(k));
      return { symptom, matched };
    })
    .filter((m) => m.matched.length > 0)
    .sort((a, b) => longest(b.matched).length - longest(a.matched).length);

  if (matches.length === 0) {
    return { specialityId: null, emergency: false, matchedKeywords: [] };
  }

  const emergency = matches.some((m) => m.symptom.emergency);
  const best = matches[0];
  if (!best) return { specialityId: null, emergency: false, matchedKeywords: [] };

  return {
    specialityId: best.symptom.specialityId ? String(best.symptom.specialityId) : null,
    emergency,
    matchedKeywords: best.matched,
  };
}
