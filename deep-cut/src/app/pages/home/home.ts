import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PosterCard } from '../../components/poster-card/poster-card';
import { Icon } from '../../components/icon/icon';
import { ArtService } from '../../core/art.service';
import { HistoryService, dayKey } from '../../core/history.service';
import { SettingsService } from '../../core/settings.service';
import { TmdbService } from '../../core/tmdb.service';
import { ALL_TOPICS, SHELVES, featuresFrom, topicParams } from '../../core/topics';

type Tab = 'all' | 'actors' | 'directors' | 'movies' | 'genres';

@Component({
  selector: 'app-home',
  imports: [RouterLink, PosterCard, Icon],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private artSvc = inject(ArtService);
  private history = inject(HistoryService);
  private settings = inject(SettingsService).settings;

  protected readonly hasToken = inject(TmdbService).hasToken;
  protected readonly features = featuresFrom(new Date(), 4);
  protected readonly art = this.artSvc.art;
  protected readonly topicParams = topicParams;

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'actors', label: 'Actors' },
    { id: 'directors', label: 'Directors' },
    { id: 'movies', label: 'Movies' },
    { id: 'genres', label: 'Genres' },
  ];
  protected readonly tab = signal<Tab>('all');
  protected readonly shelves = computed(() => (this.tab() === 'all' ? SHELVES : SHELVES.filter((s) => s.tab === this.tab())));

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const name = this.settings().name.trim();
    return name ? `${part}, ${name}` : part;
  });

  protected readonly todaysGame = computed(() => this.history.games().find((g) => g.daily && g.dayKey === dayKey()));
  /** Most recent game per topic, with that topic's best score. */
  protected readonly recent = computed(() => {
    const seen = new Map<string, { topic: import('../../core/models').Topic; id: string; best: number; max: number }>();
    for (const g of this.history.games()) {
      const k = `${g.topic.kind}:${g.topic.id}`;
      const e = seen.get(k);
      if (!e) seen.set(k, { topic: g.topic, id: g.id, best: g.total, max: g.results.length * 100 });
      else if (g.total > e.best) Object.assign(e, { best: g.total, max: g.results.length * 100 });
    }
    return [...seen.values()].slice(0, 8);
  });

  /** Carousel position, for the dot indicators. */
  protected readonly slide = signal(0);
  private carousel = viewChild<ElementRef<HTMLElement>>('carousel');

  constructor() {
    this.artSvc.load(ALL_TOPICS);
  }

  protected artFor(i: number) {
    return this.art()[this.artSvc.key(this.features[i])];
  }

  protected onScroll(el: HTMLElement) {
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    this.slide.set(Math.round(el.scrollLeft / (card.offsetWidth + 16)));
  }

  protected goTo(i: number) {
    const el = this.carousel()?.nativeElement;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' });
  }

  protected selectTab(t: Tab) {
    this.tab.set(t);
  }
}
