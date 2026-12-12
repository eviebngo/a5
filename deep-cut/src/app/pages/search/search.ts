import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, from, of, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Icon } from '../../components/icon/icon';
import { MultiResult, TmdbService } from '../../core/tmdb.service';
import { DECADES, GENRE_OPTIONS } from '../../core/topics';

interface SearchHit {
  kind: 'person' | 'movie';
  id: number;
  name: string;
  detail: string;
  image: string | null;
}

@Component({
  selector: 'app-search',
  imports: [FormsModule, RouterLink, Icon],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class Search {
  private tmdb = inject(TmdbService);
  private router = inject(Router);

  protected query = '';
  protected readonly hits = signal<SearchHit[]>([]);
  protected readonly searching = signal(false);
  protected readonly searched = signal(false);
  private search$ = new Subject<string>();

  protected readonly genres = GENRE_OPTIONS;
  protected readonly decades = DECADES;
  protected readonly genreId = signal(27);
  protected readonly decade = signal(1990);

  constructor() {
    this.search$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((q) => {
          if (q.trim().length < 2) return of(null);
          this.searching.set(true);
          return from(this.tmdb.searchMulti(q.trim())).pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((res) => {
        this.searching.set(false);
        this.searched.set(!!res);
        this.hits.set(res ? this.toHits(res.results) : []);
      });
  }

  private toHits(results: MultiResult[]): SearchHit[] {
    const out: SearchHit[] = [];
    for (const r of results) {
      if (r.media_type === 'movie' && r.vote_count > 20) {
        out.push({ kind: 'movie', id: r.id, name: r.title, detail: `Movie · ${r.release_date?.slice(0, 4) || 'TBA'}`, image: TmdbService.img(r.poster_path, 'w92') });
      } else if (r.media_type === 'person' && r.popularity > 0.5) {
        const role = r.known_for_department === 'Directing' ? 'Director' : r.known_for_department === 'Acting' ? 'Actor' : (r.known_for_department ?? 'Person');
        const known = (r.known_for ?? []).map((k) => k.title).filter(Boolean).slice(0, 2).join(', ');
        out.push({ kind: 'person', id: r.id, name: r.name, detail: known ? `${role} · ${known}` : role, image: TmdbService.img(r.profile_path, 'w92') });
      }
    }
    return out.slice(0, 8);
  }

  protected onQuery(q: string) {
    this.search$.next(q);
  }

  protected playGenre() {
    this.router.navigate(['/play'], { queryParams: { kind: 'genre', id: `${this.genreId()}-${this.decade()}` } });
  }

  protected genreName() {
    return this.genres.find((g) => g.id === this.genreId())?.name ?? '';
  }
}
