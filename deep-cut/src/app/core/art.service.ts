import { Injectable, inject, signal } from '@angular/core';
import { CuratedTopic } from './topics';
import { TmdbService } from './tmdb.service';

export interface TopicArt {
  poster: string | null;
  backdrop: string | null;
  /** e.g. "Known for Forrest Gump" or "1997 · 4.6k ratings" */
  meta: string;
}

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** Looks up posters/backdrops for curated topics so the home page can be image-first. */
@Injectable({ providedIn: 'root' })
export class ArtService {
  private tmdb = inject(TmdbService);
  readonly art = signal<Record<string, TopicArt>>({});
  private requested = new Set<string>();

  key(t: CuratedTopic) {
    return `${t.kind}:${t.query}`;
  }

  load(topics: CuratedTopic[]) {
    if (!this.tmdb.hasToken) return;
    for (const t of topics) {
      const k = this.key(t);
      if (this.requested.has(k)) continue;
      this.requested.add(k);
      this.fetch(t)
        .then((a) => this.art.update((m) => ({ ...m, [k]: a })))
        .catch(() => this.requested.delete(k));
    }
  }

  private async fetch(t: CuratedTopic): Promise<TopicArt> {
    if (t.kind === 'person') {
      const p = (await this.tmdb.searchPerson(t.query)).results[0];
      // Backdrop from their most-rated live-action film (voice roles make odd hero images).
      const details = p ? await this.tmdb.person(p.id) : null;
      const credits = details ? (p!.known_for_department === 'Directing' ? details.movie_credits.crew.filter((m) => m.job === 'Director') : details.movie_credits.cast) : [];
      const best = credits.filter((m) => m.backdrop_path && !(m.genre_ids ?? []).includes(16)).sort((a, b) => b.vote_count - a.vote_count)[0];
      return {
        poster: TmdbService.img(p?.profile_path, 'w342'),
        backdrop: TmdbService.img(best?.backdrop_path, 'w1280'),
        meta: t.blurb,
      };
    }
    if (t.kind === 'movie') {
      const m = [...(await this.tmdb.searchMovie(t.query)).results].sort((a, b) => b.vote_count - a.vote_count)[0];
      return {
        poster: TmdbService.img(m?.poster_path, 'w342'),
        backdrop: TmdbService.img(m?.backdrop_path, 'w1280'),
        meta: m ? `${m.release_date?.slice(0, 4)} · ${fmt(m.vote_count)} ratings` : '',
      };
    }
    const [g, d] = t.query.split('-').map(Number);
    const r = await this.tmdb.discoverDecade(g, d, 'desc');
    const top = r.results.find((m) => m.backdrop_path) ?? r.results[0];
    return {
      poster: TmdbService.img(top?.poster_path, 'w342'),
      backdrop: TmdbService.img(top?.backdrop_path, 'w1280'),
      meta: `${fmt(r.total_results)} movies`,
    };
  }
}
