import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/icon/icon';
import { HistoryService } from '../../core/history.service';
import { shape } from '../../core/match';
import { GameRecord, TopicKind } from '../../core/models';

const KIND_LABEL: Record<TopicKind, string> = { person: 'People', movie: 'Movies', genre: 'Genres' };

@Component({
  selector: 'app-history',
  imports: [RouterLink, DatePipe, DecimalPipe, Icon],
  templateUrl: './history.html',
  styleUrl: './history.scss',
})
export class History {
  private history = inject(HistoryService);
  protected readonly games = this.history.games;
  protected readonly filter = signal<'all' | TopicKind>('all');
  protected readonly confirmingClear = signal(false);
  protected readonly status = signal('');
  protected readonly kindLabel = KIND_LABEL;
  protected readonly filters: ('all' | TopicKind)[] = ['all', 'person', 'movie', 'genre'];

  protected readonly shown = computed(() => {
    const f = this.filter();
    return f === 'all' ? this.games() : this.games().filter((g) => g.topic.kind === f);
  });

  protected readonly stats = computed(() => {
    const games = this.games();
    const answers = games.flatMap((g) => g.results);
    const correct = answers.filter((r) => r.match);
    return {
      played: games.length,
      best: games.reduce<GameRecord | null>((b, g) => (!b || g.total > b.total ? g : b), null),
      avgPerAnswer: correct.length ? correct.reduce((s, r) => s + r.points, 0) / correct.length : 0,
      accuracy: answers.length ? correct.length / answers.length : 0,
      deepCuts: correct.filter((r) => shape(r.match!.rarity) >= 0.6).length,
      deepest: correct.reduce<(typeof correct)[number] | null>((b, r) => (!b || r.match!.rarity > b.match!.rarity ? r : b), null),
    };
  });

  /** Last 10 games, oldest → newest, for the bar chart. */
  protected readonly recent = computed(() => this.games().slice(0, 10).reverse());
  protected readonly chartMax = computed(() => Math.max(100, ...this.recent().map((g) => g.total)));

  protected async remove(g: GameRecord) {
    await this.history.remove(g.id);
    this.status.set(`Deleted ${g.topic.label} from your history.`);
  }

  protected async clearAll() {
    await this.history.clear();
    this.confirmingClear.set(false);
    this.status.set('History cleared.');
  }
}
