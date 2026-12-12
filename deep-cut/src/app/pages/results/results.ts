import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AnswerCard } from '../../components/answer-card/answer-card';
import { Icon } from '../../components/icon/icon';
import { HistoryService } from '../../core/history.service';
import { GameRecord } from '../../core/models';

@Component({
  selector: 'app-results',
  imports: [RouterLink, AnswerCard, DatePipe, Icon],
  templateUrl: './results.html',
  styleUrl: './results.scss',
})
export class Results {
  private history = inject(HistoryService);
  /** Route param, bound via withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly game = signal<GameRecord | null | undefined>(undefined);
  protected readonly copied = signal('');

  protected readonly playAgainParams = computed(() => {
    const t = this.game()?.topic;
    return t ? { kind: t.kind, id: t.id } : {};
  });

  /** Answers grouped by round. */
  protected readonly rounds = computed(() => {
    const g = this.game();
    if (!g) return [];
    const map = new Map<number, { round: number; total: number; items: { r: GameRecord['results'][number]; n: number }[] }>();
    g.results.forEach((r, i) => {
      const k = r.round ?? 1;
      const e = map.get(k) ?? { round: k, total: 0, items: [] };
      e.items.push({ r, n: i + 1 });
      e.total += r.points;
      map.set(k, e);
    });
    return [...map.values()];
  });

  /** Max possible is 100 per prompt. */
  protected readonly maxScore = computed(() => (this.game()?.results.length ?? 3) * 100);

  protected readonly verdict = computed(() => {
    const g = this.game();
    if (!g) return '';
    const pct = g.total / this.maxScore();
    if (pct >= 0.75) return 'Excellent. Mostly answers almost nobody would think of.';
    if (pct >= 0.55) return 'Great round. You went past the obvious picks.';
    if (pct >= 0.35) return 'Good round. A few deeper answers would push it higher.';
    if (pct > 0) return 'Mostly well-known answers. Try going for less obvious ones.';
    return 'No points this time. Try a topic you know better.';
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.history.get(id).then((g) => this.game.set(g ?? null));
    });
  }

  /** Spoiler-free summary for sharing, e.g. "Deep Cut · Tom Hanks · 212/300 🎞🎞🎞🎞▫️ …". */
  protected async share() {
    const g = this.game();
    if (!g) return;
    const reel = (r: number | undefined) => {
      if (r === undefined) return '⬛⬛⬛⬛⬛';
      const n = Math.max(1, Math.ceil(r * 5));
      return '🟥'.repeat(n) + '⬛'.repeat(5 - n);
    };
    const lines = [
      `Deep Cut · ${g.topic.label}`,
      `${g.total}/${this.maxScore()} · ${g.results.length} questions`,
      ...g.results.map((r) => `${reel(r.match?.rarity)}${r.rank ? ` #${r.rank}` : ''}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      this.copied.set('Copied to clipboard!');
    } catch {
      this.copied.set("Couldn't copy. Your browser blocked clipboard access.");
    }
    setTimeout(() => this.copied.set(''), 4000);
  }
}
