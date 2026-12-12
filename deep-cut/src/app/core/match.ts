import { Candidate } from './models';

/** Lowercase, strip accents/punctuation/leading articles so "The Dark Knight" ≈ "dark knight". */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^(the|a|an) /, '')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** How many typos we forgive for a name of this length. */
function tolerance(len: number): number {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  if (len <= 12) return 2;
  return 3;
}

/** All the spellings we accept for a candidate. */
export function namesFor(c: Pick<Candidate, 'name' | 'aliases'>): string[] {
  const out = new Set<string>();
  for (const raw of [c.name, ...(c.aliases ?? [])]) {
    if (!raw) continue;
    const n = normalize(raw);
    if (n) out.add(n);
    // "Harry Potter and the Sorcerer's Stone" / "Mission: Impossible – Fallout" → accept the part after the colon too
    const parts = raw.split(/[:–—]/);
    if (parts.length > 1) {
      const tail = normalize(parts[parts.length - 1]);
      if (tail.length >= 4) out.add(tail);
    }
  }
  return [...out];
}

/** Score how well a guess matches a candidate: 0 = exact, higher = worse, Infinity = no match. */
export function matchScore(guess: string, c: Pick<Candidate, 'name' | 'aliases'>): number {
  const g = normalize(guess);
  if (!g) return Infinity;
  let best = Infinity;
  for (const name of namesFor(c)) {
    const d = levenshtein(g, name);
    if (d <= tolerance(name.length)) best = Math.min(best, d);
  }
  return best;
}

/**
 * Find the candidate a guess refers to. Accepts typos, and for people a unique
 * last name ("Pacino" → Al Pacino) as long as only one candidate has it.
 */
export function findMatch(guess: string, candidates: Candidate[]): Candidate | null {
  let best: Candidate | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const s = matchScore(guess, c);
    // Prefer the closer match, then the more famous one (lower rarity) on ties.
    if (s < bestScore || (s === bestScore && best && c.rarity < best.rarity)) {
      best = c;
      bestScore = s;
    }
  }
  if (best) return best;

  const g = normalize(guess);
  if (g.length >= 3 && !g.includes(' ')) {
    const byLast = candidates.filter(
      (c) => c.kind === 'person' && levenshtein(g, normalize(c.name).split(' ').pop() ?? '') <= tolerance(g.length) - (g.length > 6 ? 1 : 0),
    );
    if (byLast.length === 1) return byLast[0];
  }
  return null;
}

/**
 * Raw rarity bunches up in the middle (a log scale squashes a film with 1k ratings close to one with 30k),
 * so curve it upward a little: mid-tier answers feel like real finds without making blockbusters worth more.
 */
export function shape(rarity: number): number {
  return Math.pow(Math.min(1, Math.max(0, rarity)), 0.7);
}

/** Points for an answer: 10 for the most obvious, up to 100 for the deepest cut. */
export function pointsFor(rarity: number): number {
  return Math.round(10 + 90 * shape(rarity));
}

export function rarityLabel(raw: number): string {
  const rarity = shape(raw);
  if (rarity < 0.2) return 'Obvious';
  if (rarity < 0.4) return 'Popular';
  if (rarity < 0.6) return 'Solid';
  if (rarity < 0.8) return 'Deep cut';
  return 'Very deep cut';
}
