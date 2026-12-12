import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TMDB_TOKEN } from './tmdb.config';

const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';

export interface TmdbMovie {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_count: number;
  vote_average?: number;
  popularity?: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  // when it comes from a person's credits:
  character?: string;
  job?: string;
  department?: string;
  order?: number;
}

export interface TmdbPerson {
  id: number;
  name: string;
  original_name?: string;
  profile_path?: string | null;
  popularity: number;
  known_for_department?: string;
  known_for?: (TmdbMovie & { media_type?: string })[];
  character?: string;
  job?: string;
  order?: number;
}

export interface PersonDetails extends TmdbPerson {
  movie_credits: { cast: TmdbMovie[]; crew: TmdbMovie[] };
}

export interface MovieDetails extends TmdbMovie {
  credits: { cast: TmdbPerson[]; crew: TmdbPerson[] };
}

export interface Paged<T> {
  page: number;
  results: T[];
  total_results: number;
  total_pages: number;
}

export type MultiResult =
  | (TmdbMovie & { media_type: 'movie' })
  | (TmdbPerson & { media_type: 'person' })
  | { media_type: 'tv'; id: number };

@Injectable({ providedIn: 'root' })
export class TmdbService {
  private http = inject(HttpClient);
  private cache = new Map<string, Promise<unknown>>();

  get hasToken(): boolean {
    return !!TMDB_TOKEN && !TMDB_TOKEN.startsWith('PASTE_');
  }

  /** GET with in-memory caching so replays and validation don't re-fetch. */
  private get<T>(path: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
    let httpParams = new HttpParams({ fromObject: { language: 'en-US', ...params } });
    let headers = new HttpHeaders();
    // Support both the v4 read-access token (JWT, "eyJ…") and a v3 api key.
    if (TMDB_TOKEN.startsWith('eyJ')) {
      headers = headers.set('Authorization', `Bearer ${TMDB_TOKEN}`);
    } else {
      httpParams = httpParams.set('api_key', TMDB_TOKEN);
    }
    const key = `${path}?${httpParams.toString()}`;
    if (!this.cache.has(key)) {
      const req = firstValueFrom(this.http.get<T>(`${API}${path}`, { headers, params: httpParams }));
      req.catch(() => this.cache.delete(key));
      this.cache.set(key, req);
    }
    return this.cache.get(key) as Promise<T>;
  }

  static img(path: string | null | undefined, size: 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' = 'w185'): string | null {
    return path ? `${IMG}${size}${path}` : null;
  }

  searchMulti(query: string) {
    return this.get<Paged<MultiResult>>('/search/multi', { query, include_adult: false });
  }

  searchMovie(query: string) {
    return this.get<Paged<TmdbMovie>>('/search/movie', { query, include_adult: false });
  }

  searchPerson(query: string) {
    return this.get<Paged<TmdbPerson>>('/search/person', { query, include_adult: false });
  }

  person(id: number | string) {
    return this.get<PersonDetails>(`/person/${id}`, { append_to_response: 'movie_credits' });
  }

  movie(id: number | string) {
    return this.get<MovieDetails>(`/movie/${id}`, { append_to_response: 'credits' });
  }

  genres() {
    return this.get<{ genres: { id: number; name: string }[] }>('/genre/movie/list');
  }

  /** Movies in a genre released within a decade, sorted by how many people have rated them. */
  discoverDecade(genreId: number, decade: number, order: 'desc' | 'asc' = 'desc', minVotes = 0, page = 1) {
    return this.discover({ genreId, from: decade, to: decade + 9, order, minVotes, page });
  }

  /** Flexible discover query: genre + year range + optional rating filters. */
  discover(q: { genreId: number; from: number; to: number; order?: 'desc' | 'asc'; minVotes?: number; minAvg?: number; maxAvg?: number; page?: number }) {
    const params: Record<string, string | number | boolean> = {
      with_genres: q.genreId,
      'primary_release_date.gte': `${q.from}-01-01`,
      'primary_release_date.lte': `${q.to}-12-31`,
      sort_by: `vote_count.${q.order ?? 'desc'}`,
      'vote_count.gte': q.minVotes ?? 0,
      include_adult: false,
      page: q.page ?? 1,
    };
    if (q.minAvg !== undefined) params['vote_average.gte'] = q.minAvg;
    if (q.maxAvg !== undefined) params['vote_average.lte'] = q.maxAvg;
    return this.get<Paged<TmdbMovie>>('/discover/movie', params);
  }
}
