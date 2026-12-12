import { Injectable, inject } from '@angular/core';
import { findMatch, matchScore } from './match';
import { Candidate, PromptReveal, Topic } from './models';
import { MovieDetails, PersonDetails, TmdbMovie, TmdbPerson, TmdbService } from './tmdb.service';

export interface Rank {
  rank: number;
  of: number;
}

/** A playable prompt. Validation may hit the API, so everything is async. */
export interface LivePrompt {
  text: string;
  answerKind: 'movie' | 'person';
  placeholder: string;
  /** How many valid answers exist, when we know (shown as "84 possible answers"). */
  validCount: number | null;
  /** `pickedId` is set when the player chose a suggestion from the autocomplete list. */
  check(guess: string, pickedId?: number): Promise<Candidate | null>;
  /** Where the answer ranks by popularity among all valid answers (1 = the most common answer). */
  rank(c: Candidate): Promise<Rank | null>;
  reveal(): Promise<PromptReveal>;
}

type Factory = () => Promise<LivePrompt | null>;

/**
 * One game on one topic. Questions come from a queue of factories that are only run when needed,
 * so round 1 starts fast and later rounds fetch their own data.
 */
export class GameSession {
  constructor(
    readonly topic: Topic,
    private queue: Factory[],
  ) {}

  get exhausted(): boolean {
    return this.queue.length === 0;
  }

  async nextRound(size = 3): Promise<LivePrompt[]> {
    const out: LivePrompt[] = [];
    while (out.length < size && this.queue.length) {
      const make = this.queue.shift()!;
      try {
        const p = await make();
        if (p && (p.validCount === null || p.validCount >= 3)) out.push(p);
      } catch (e) {
        console.warn('Skipped a question that failed to load', e);
      }
    }
    return out;
  }
}

export class TopicError extends Error {}

const today = new Date().toISOString().slice(0, 10);
const year = (d?: string) => (d ? d.slice(0, 4) : '');
const decadeOf = (d?: string) => (d ? Math.floor(+d.slice(0, 4) / 10) * 10 : NaN);
const isReleased = (m: TmdbMovie) => !!m.release_date && m.release_date <= today;
const isSelf = (m: TmdbMovie) => /\b(self|himself|herself|themselves|narrator \(voice\)|archive)/i.test(m.character ?? '');
const isDoc = (m: TmdbMovie) => (m.genre_ids ?? []).includes(99);
const byVotes = (a: TmdbMovie, b: TmdbMovie) => b.vote_count - a.vote_count;

/** Popular ≈ 0, obscure ≈ 1, on a log scale relative to the most-voted item. */
function logRarity(votes: number, maxVotes: number): number {
  if (maxVotes <= 0) return 0.5;
  return Math.min(1, Math.max(0, 1 - Math.log(votes + 1) / Math.log(maxVotes + 1)));
}

function dedupe<T extends { id: number }>(items: T[]): T[] {
  const seen = new Set<number>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

function movieCandidate(m: TmdbMovie, maxVotes: number, detail?: string): Candidate {
  return {
    id: m.id,
    kind: 'movie',
    name: m.title,
    aliases: m.original_title && m.original_title !== m.title ? [m.original_title] : [],
    detail: detail ?? year(m.release_date),
    image: TmdbService.img(m.poster_path),
    rarity: logRarity(m.vote_count, maxVotes),
    votes: m.vote_count,
  };
}

/**
 * Rarity within a list = half "how famous is it in absolute terms" (log of rating count)
 * + half "where does it rank in this list". The rank half matters for people whose every
 * film is a hit: Nolan's least-seen movie should still count as a deep cut for Nolan.
 */
function blendWithRank<T>(items: T[], weight: (t: T) => number, make: (t: T, rarity: number) => Candidate): Candidate[] {
  const max = Math.max(0, ...items.map(weight));
  const sorted = items.map(weight).sort((a, b) => b - a);
  const n = Math.max(1, items.length - 1);
  return items.map((t) => {
    const w = weight(t);
    const rank = sorted.indexOf(w) / n; // ties share the best rank
    return make(t, 0.5 * logRarity(w, max) + 0.5 * rank);
  });
}

function movieCandidates(movies: TmdbMovie[]): Candidate[] {
  return blendWithRank(dedupe(movies), (m) => m.vote_count, (m, r) => ({ ...movieCandidate(m, 1), rarity: r }));
}

/** Cast by billing order: the lead is the obvious answer, the 40th-billed is a deep cut. */
function castCandidates(cast: TmdbPerson[], excludeIds: number[] = []): Candidate[] {
  const list = dedupe(cast).filter((p) => !excludeIds.includes(p.id));
  const n = Math.max(2, list.length);
  return list.map((p, i) => ({
    id: p.id,
    kind: 'person' as const,
    name: p.name,
    aliases: p.original_name && p.original_name !== p.name ? [p.original_name] : [],
    detail: p.character ? `as ${p.character}` : undefined,
    image: TmdbService.img(p.profile_path),
    rarity: Math.log(i + 1) / Math.log(n),
  }));
}

/** People weighted by how much they matter to the topic (e.g. collaborations × popularity). */
function weightedPeople(entries: { person: TmdbPerson; weight: number; detail: string }[]): Candidate[] {
  const unique = dedupe(entries.map((e) => ({ ...e, id: e.person.id })));
  return blendWithRank(unique, (e) => e.weight, (e, r) => ({
    id: e.person.id,
    kind: 'person',
    name: e.person.name,
    detail: e.detail,
    image: TmdbService.img(e.person.profile_path),
    rarity: r,
  }));
}

function listReveal(cands: Candidate[]): PromptReveal {
  const byRarity = [...cands].sort((a, b) => a.rarity - b.rarity);
  const obvious = byRarity.slice(0, 3);
  // Deep answers worth bragging about: obscure but real (has artwork, enough ratings), not the absolute bottom.
  let deep = byRarity.filter((c) => c.image && c.rarity >= 0.45 && c.rarity <= 0.93 && (c.votes ?? 99) >= 40 && !obvious.includes(c));
  if (deep.length < 3) deep = byRarity.filter((c) => !obvious.includes(c));
  return { obvious, deep: deep.slice(-3).reverse() };
}

function listPrompt(text: string, answerKind: 'movie' | 'person', cands: Candidate[]): LivePrompt {
  const ordered = [...cands].sort((a, b) => a.rarity - b.rarity);
  return {
    text,
    answerKind,
    placeholder: answerKind === 'movie' ? 'Type a movie title' : 'Type a name',
    validCount: cands.length,
    check: async (guess, pickedId) => (pickedId !== undefined ? cands.find((c) => c.id === pickedId) : undefined) ?? findMatch(guess, cands),
    rank: async (c) => ({ rank: ordered.findIndex((o) => o.id === c.id) + 1, of: ordered.length }),
    reveal: async () => listReveal(cands),
  };
}

@Injectable({ providedIn: 'root' })
export class GameService {
  private tmdb = inject(TmdbService);

  /** Resolve a topic name like "Tom Hanks" into a TMDB-backed topic. */
  async resolve(kind: 'person' | 'movie', query: string): Promise<Topic> {
    if (kind === 'person') {
      const r = await this.tmdb.searchPerson(query);
      const p = r.results[0];
      if (!p) throw new TopicError(`Couldn't find anyone called “${query}”.`);
      return { kind, id: String(p.id), label: p.name, image: TmdbService.img(p.profile_path) };
    }
    const r = await this.tmdb.searchMovie(query);
    const m = [...r.results].sort(byVotes)[0];
    if (!m) throw new TopicError(`Couldn't find a movie called “${query}”.`);
    return { kind, id: String(m.id), label: m.title, image: TmdbService.img(m.poster_path) };
  }

  async start(topic: Topic): Promise<GameSession> {
    switch (topic.kind) {
      case 'person':
        return this.personSession(await this.tmdb.person(topic.id));
      case 'movie':
        return this.movieSession(await this.tmdb.movie(topic.id));
      case 'genre': {
        const [g, d] = topic.id.split('-').map(Number);
        return this.genreSession(g, d);
      }
    }
  }

  // ───────────────────────── Shared building blocks ─────────────────────────

  private actingCredits(p: PersonDetails): TmdbMovie[] {
    return dedupe(p.movie_credits.cast.filter((m) => isReleased(m) && !isSelf(m) && !isDoc(m)));
  }

  private directingCredits(p: PersonDetails): TmdbMovie[] {
    return dedupe(p.movie_credits.crew.filter((m) => m.job === 'Director' && isReleased(m)));
  }

  /** "Name someone in the cast of X" for a given film. */
  private castOf(film: TmdbMovie | undefined, exclude: number[], phrasing: (title: string) => string): Factory {
    return async () => {
      if (!film) return null;
      const d = await this.tmdb.movie(film.id);
      return listPrompt(phrasing(`${d.title} (${year(d.release_date)})`), 'person', castCandidates(d.credits.cast, exclude));
    };
  }

  /** "Name another movie starring <person>". */
  private moviesOf(personId: number | undefined, text: (name: string) => string, excludeMovie?: number): Factory {
    return async () => {
      if (!personId) return null;
      const p = await this.tmdb.person(personId);
      return listPrompt(text(p.name), 'movie', movieCandidates(this.actingCredits(p).filter((m) => m.id !== excludeMovie)));
    };
  }

  /** "Name another movie scored/written by <crew member>". */
  private crewWork(film: MovieDetails, jobs: string[], phrasing: (name: string, title: string) => string): Factory {
    return async () => {
      const member = film.credits.crew.find((c) => c.job && jobs.includes(c.job));
      if (!member) return null;
      const p = await this.tmdb.person(member.id);
      const work = dedupe(p.movie_credits.crew.filter((m) => m.job && jobs.includes(m.job) && isReleased(m) && m.id !== film.id));
      return work.length >= 3 ? listPrompt(phrasing(member.name, film.title), 'movie', movieCandidates(work)) : null;
    };
  }

  private async genreNames(): Promise<Map<number, string>> {
    const { genres } = await this.tmdb.genres();
    return new Map(genres.map((g) => [g.id, g.name.toLowerCase().replace('science fiction', 'sci-fi')]));
  }

  // ───────────────────────── People ─────────────────────────

  private async personSession(p: PersonDetails): Promise<GameSession> {
    const acting = this.actingCredits(p);
    const directing = this.directingCredits(p);
    const isDirector = p.known_for_department === 'Directing' ? directing.length >= 2 : directing.length >= 3 && acting.length < 5;
    const signature = [...(isDirector ? directing : acting)].filter((m) => m.backdrop_path).sort(byVotes)[0];
    const topic: Topic = {
      kind: 'person',
      id: String(p.id),
      label: p.name,
      image: TmdbService.img(p.profile_path, 'w342'),
      backdrop: TmdbService.img(signature?.backdrop_path, 'w1280'),
    };
    if (isDirector) return new GameSession(topic, this.directorQueue(p, directing));
    if (acting.length < 3) throw new TopicError(`${p.name} doesn't have enough movie credits to make a good game. Try someone else!`);
    return new GameSession(topic, this.actorQueue(p, acting));
  }

  private actorQueue(p: PersonDetails, acting: TmdbMovie[]): Factory[] {
    const top = [...acting].sort(byVotes);
    const topDecade = decadeOf(top[0].release_date);

    // Decades with at least 3 films, the big hit's decade last (so we don't keep asking about the same era).
    const byDecade = new Map<number, TmdbMovie[]>();
    for (const m of acting) byDecade.set(decadeOf(m.release_date), [...(byDecade.get(decadeOf(m.release_date)) ?? []), m]);
    const decades = [...byDecade.entries()]
      .filter(([, ms]) => ms.length >= 3)
      .sort((a, b) => (a[0] === topDecade ? 1 : 0) - (b[0] === topDecade ? 1 : 0) || b[1].length - a[1].length);
    const decade = (i: number): Factory => async () =>
      decades[i] ? listPrompt(`Name a ${p.name} movie from the ${decades[i][0]}s.`, 'movie', movieCandidates(decades[i][1])) : null;

    // Their most common genres other than drama (e.g. "Name a comedy movie starring Tom Hanks").
    const genreCounts = new Map<number, number>();
    for (const m of acting) for (const g of m.genre_ids ?? []) if (g !== 18) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    const topGenres = [...genreCounts.entries()].filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1]).map(([g]) => g);
    const genre = (i: number): Factory => async () => {
      const g = topGenres[i];
      if (g === undefined) return null;
      const name = (await this.genreNames()).get(g) ?? 'genre';
      const article = /^[aeiou]/.test(name) ? 'an' : 'a';
      return listPrompt(`Name ${article} ${name} movie starring ${p.name}.`, 'movie', movieCandidates(acting.filter((m) => m.genre_ids?.includes(g))));
    };

    const directors: Factory = async () => {
      // Their 30 most-rated films (not just the top 10, which missed directors like Ron Howard for Tom Hanks).
      const films = await Promise.all(top.slice(0, 30).map((m) => this.tmdb.movie(m.id)));
      const seen = new Map<number, { person: TmdbPerson; weight: number; films: string[] }>();
      for (const f of films) {
        for (const d of f.credits.crew.filter((c) => c.job === 'Director' && c.id !== p.id)) {
          const e = seen.get(d.id) ?? { person: d, weight: 0, films: [] };
          e.weight += f.vote_count;
          e.films.push(f.title);
          seen.set(d.id, e);
        }
      }
      return listPrompt(
        `Name a director who has directed ${p.name}.`,
        'person',
        weightedPeople([...seen.values()].map((e) => ({ person: e.person, weight: e.weight, detail: `directed ${e.films.join(', ')}` }))),
      );
    };

    const costar = (i: number) => this.castOf(top[i], [p.id], (t) => `Name someone else in the cast of ${t}.`);
    const movies = (text: string): Factory => async () => listPrompt(text, 'movie', movieCandidates(acting));

    return [
      movies(`Name a movie starring ${p.name}.`),
      costar(0),
      decade(0),
      directors,
      costar(1),
      genre(0),
      decade(1),
      costar(2),
      genre(1),
      movies(`Name another movie starring ${p.name}.`),
      costar(3),
      decade(2),
    ];
  }

  private directorQueue(p: PersonDetails, directing: TmdbMovie[]): Factory[] {
    const top = [...directing].sort(byVotes);

    // Their regular actors: appearances across their 6 biggest films.
    type Collab = { person: TmdbPerson; count: number; films: string[] };
    let collaborators: Promise<Collab[]> | null = null;
    const getCollaborators = () =>
      (collaborators ??= Promise.all(top.slice(0, 6).map((m) => this.tmdb.movie(m.id))).then((films) => {
        const map = new Map<number, Collab>();
        for (const f of films) {
          for (const c of dedupe(f.credits.cast).slice(0, 25)) {
            if (c.id === p.id) continue;
            const e = map.get(c.id) ?? { person: c, count: 0, films: [] };
            e.count++;
            e.films.push(f.title);
            map.set(c.id, e);
          }
        }
        return [...map.values()].sort((a, b) => b.count - a.count || b.person.popularity - a.person.popularity);
      }));

    const unionCast: Factory = async () => {
      const all = await getCollaborators();
      return listPrompt(
        `Name an actor who has appeared in a ${p.name} film.`,
        'person',
        weightedPeople(all.map((e) => ({ person: e.person, weight: e.person.popularity * e.count, detail: `in ${e.films.join(', ')}` }))),
      );
    };
    const collaborator = (i: number): Factory => async () => {
      const c = (await getCollaborators())[i];
      if (!c || c.count < 2) return null;
      return this.moviesOf(c.person.id, (n) => `${n} has worked with ${p.name} ${c.count} times. Name any movie ${n} acted in.`)();
    };
    const decade: Factory = async () => {
      const groups = new Map<number, TmdbMovie[]>();
      for (const m of directing) groups.set(decadeOf(m.release_date), [...(groups.get(decadeOf(m.release_date)) ?? []), m]);
      const best = [...groups.entries()].filter(([, ms]) => ms.length >= 3).sort((a, b) => b[1].length - a[1].length)[0];
      return best ? listPrompt(`Name a film ${p.name} directed in the ${best[0]}s.`, 'movie', movieCandidates(best[1])) : null;
    };
    const composer: Factory = async () =>
      this.crewWork(await this.tmdb.movie(top[0].id), ['Original Music Composer', 'Music'], (n, t) => `${t} was scored by ${n}. Name another movie they scored.`)();
    const castOf = (i: number) => this.castOf(top[i], [p.id], (t) => `Name someone in the cast of ${t}.`);

    return [
      async () => listPrompt(`Name a film directed by ${p.name}.`, 'movie', movieCandidates(directing)),
      unionCast,
      collaborator(0),
      castOf(0),
      decade,
      collaborator(1),
      castOf(1),
      composer,
      async () => listPrompt(`Name another film directed by ${p.name}.`, 'movie', movieCandidates(directing)),
      castOf(2),
      collaborator(2),
      castOf(3),
    ];
  }

  // ───────────────────────── Movies ─────────────────────────

  private async movieSession(m: MovieDetails): Promise<GameSession> {
    const cast = dedupe(m.credits.cast);
    if (cast.length < 4) throw new TopicError(`${m.title} doesn't have enough cast info for a good game. Try another movie!`);
    const topic: Topic = {
      kind: 'movie',
      id: String(m.id),
      label: m.title,
      image: TmdbService.img(m.poster_path, 'w342'),
      backdrop: TmdbService.img(m.backdrop_path, 'w1280'),
    };
    const t = `${m.title} (${year(m.release_date)})`;
    const director = m.credits.crew.find((c) => c.job === 'Director');
    const directorFilms: Factory = async () => {
      if (!director) return null;
      const films = this.directingCredits(await this.tmdb.person(director.id)).filter((x) => x.id !== m.id);
      return films.length >= 2 ? listPrompt(`${m.title} was directed by ${director.name}. Name another film they directed.`, 'movie', movieCandidates(films)) : null;
    };
    const starOf = (i: number) => this.moviesOf(cast[i]?.id, (n) => `Name another movie with ${n}.`, m.id);

    return new GameSession(topic, [
      async () => listPrompt(`Name an actor in ${t}.`, 'person', castCandidates(cast)),
      this.moviesOf(cast[0].id, (n) => `Name another movie starring ${n}.`, m.id),
      directorFilms,
      starOf(1),
      this.crewWork(m, ['Original Music Composer', 'Music'], (n, title) => `${title} was scored by ${n}. Name another movie they scored.`),
      starOf(2),
      async () => listPrompt(`Name another actor in ${t}.`, 'person', castCandidates(cast)),
      this.crewWork(m, ['Screenplay', 'Writer'], (n, title) => `${n} wrote ${title}. Name another movie they wrote.`),
      starOf(3),
      starOf(4),
      starOf(5),
      starOf(6),
    ]);
  }

  // ─────────────────────── Genre + decade ───────────────────────

  private async genreSession(genreId: number, decade: number): Promise<GameSession> {
    const [names, { genres }, top] = await Promise.all([this.genreNames(), this.tmdb.genres(), this.tmdb.discoverDecade(genreId, decade, 'desc')]);
    const gName = names.get(genreId);
    const genre = genres.find((g) => g.id === genreId);
    if (!gName || !genre || !top.results.length) throw new TopicError(`No movies found for that genre and decade.`);
    const hero = top.results.find((m) => m.backdrop_path) ?? top.results[0];
    const topic: Topic = {
      kind: 'genre',
      id: `${genreId}-${decade}`,
      label: `${decade}s ${genre.name}`,
      image: TmdbService.img(hero.poster_path, 'w342'),
      backdrop: TmdbService.img(hero.backdrop_path, 'w1280'),
    };
    const genresOf = (m: TmdbMovie) => m.genre_ids ?? m.genres?.map((g) => g.id) ?? [];
    const inRange = (m: TmdbMovie, from: number, to: number) => {
      const y = +(m.release_date ?? '0').slice(0, 4);
      return genresOf(m).includes(genreId) && y >= from && y <= to;
    };

    /** A movie prompt validated by searching TMDB, constrained by year range and optional rating. */
    const moviePrompt = (text: string, from: number, to: number, rating?: { min?: number; max?: number; minVotes: number }): Factory => async () => {
      const filters = { genreId, from, to, minAvg: rating?.min, maxAvg: rating?.max, minVotes: rating?.minVotes ?? 0 };
      const [best, deep] = await Promise.all([
        this.tmdb.discover({ ...filters, order: 'desc' }),
        this.tmdb.discover({ ...filters, order: 'asc', minVotes: Math.max(40, filters.minVotes) }),
      ]);
      if (!best.results.length) return null;
      const maxVotes = best.results[0].vote_count;
      const fits = (m: TmdbMovie) =>
        inRange(m, from, to) &&
        (rating?.min === undefined || (m.vote_average ?? 0) >= rating.min) &&
        (rating?.max === undefined || (m.vote_average ?? 10) <= rating.max) &&
        m.vote_count >= filters.minVotes;
      return {
        text,
        answerKind: 'movie',
        placeholder: 'Type a movie title',
        validCount: best.total_results,
        check: async (guess, pickedId) => {
          const r = await this.tmdb.searchMovie(guess);
          const hits = r.results
            .filter(fits)
            .map((m) => ({ m, s: m.id === pickedId ? -1 : matchScore(guess, { name: m.title, aliases: [m.original_title ?? ''] }) }))
            .filter((h) => h.s < Infinity)
            .sort((a, b) => a.s - b.s || b.m.vote_count - a.m.vote_count);
          return hits[0] ? movieCandidate(hits[0].m, maxVotes) : null;
        },
        rank: async (c) => {
          // How many qualifying movies have more ratings than this one?
          const above = await this.tmdb.discover({ ...filters, minVotes: Math.max(filters.minVotes, (c.votes ?? 0) + 1) });
          return { rank: Math.min(above.total_results + 1, best.total_results), of: best.total_results };
        },
        reveal: async () => ({
          obvious: best.results.slice(0, 3).map((m) => movieCandidate(m, maxVotes)),
          deep: deep.results.filter((m) => m.poster_path).slice(0, 3).map((m) => movieCandidate(m, maxVotes)),
        }),
      };
    };

    /** A person prompt validated by checking their filmography for a qualifying movie. */
    const personPrompt = (role: 'actor' | 'director', again = false): Factory => async () => {
      const maxVotes = top.results[0].vote_count;
      const credits = (p: PersonDetails) =>
        role === 'actor' ? p.movie_credits.cast.filter((m) => (m.order ?? 99) < 15) : p.movie_credits.crew.filter((c) => c.job === 'Director');
      const revealPeople = async (movies: TmdbMovie[]): Promise<Candidate[]> => {
        const details = await Promise.all(movies.slice(0, 3).map((m) => this.tmdb.movie(m.id)));
        return details
          .map((d): Candidate | null => {
            const person = role === 'actor' ? d.credits.cast[0] : d.credits.crew.find((c) => c.job === 'Director');
            return person
              ? {
                  id: person.id,
                  kind: 'person',
                  name: person.name,
                  detail: `${role === 'actor' ? 'in' : 'directed'} ${d.title}`,
                  image: TmdbService.img(person.profile_path),
                  rarity: logRarity(d.vote_count, maxVotes),
                }
              : null;
          })
          .filter((c): c is Candidate => !!c);
      };
      return {
        text:
          role === 'actor'
            ? `Name ${again ? 'another' : 'an'} actor who starred in a ${gName} movie from the ${decade}s.`
            : `Name ${again ? 'another person' : 'someone'} who directed a ${gName} movie in the ${decade}s.`,
        answerKind: 'person',
        placeholder: 'Type a name',
        validCount: null,
        check: async (guess, pickedId) => {
          const r = await this.tmdb.searchPerson(guess);
          const people = r.results.filter((p) => p.id === pickedId || matchScore(guess, { name: p.name }) < Infinity).slice(0, 3);
          for (const p of people) {
            const best = credits(await this.tmdb.person(p.id))
              .filter((m) => inRange(m, decade, decade + 9))
              .sort(byVotes)[0];
            if (best) {
              return {
                id: p.id,
                kind: 'person',
                name: p.name,
                detail: `${role === 'actor' ? 'in' : 'directed'} ${best.title} (${year(best.release_date)})`,
                image: TmdbService.img(p.profile_path),
                // Scored by the biggest qualifying film you could have meant.
                rarity: logRarity(best.vote_count, maxVotes),
                votes: best.vote_count,
              };
            }
          }
          return null;
        },
        rank: async () => null,
        reveal: async () => ({
          obvious: await revealPeople(top.results),
          deep: await revealPeople((await this.tmdb.discover({ genreId, from: decade, to: decade + 9, order: 'asc', minVotes: 40 })).results),
        }),
      };
    };

    const g = gName;
    const d = decade;
    return new GameSession(topic, [
      moviePrompt(`Name a ${g} movie from the ${d}s.`, d, d + 9),
      personPrompt('actor'),
      personPrompt('director'),
      moviePrompt(`Name a ${g} movie released between ${d} and ${d + 4}.`, d, d + 4),
      moviePrompt(`Name a ${g} movie from the ${d}s rated 7.5 or higher on TMDB.`, d, d + 9, { min: 7.5, minVotes: 150 }),
      moviePrompt(`Name a ${g} movie released between ${d + 5} and ${d + 9}.`, d + 5, d + 9),
      personPrompt('actor', true),
      moviePrompt(`Name a ${g} movie from the ${d}s rated below 5.5 on TMDB. The worse, the better.`, d, d + 9, { max: 5.5, minVotes: 50 }),
      personPrompt('director', true),
    ]);
  }
}
