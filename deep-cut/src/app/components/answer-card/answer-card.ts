import { Component, computed, input } from '@angular/core';
import { Candidate } from '../../core/models';
import { RarityBar } from '../rarity-bar/rarity-bar';

/** One answer: thumbnail, name, detail and rarity. Used for feedback, reveals and results. */
@Component({
  selector: 'app-answer-card',
  imports: [RarityBar],
  template: `
    <article class="card" [class.mine]="highlight()">
      <div class="thumb" [class.person]="item().kind === 'person'">
        @if (item().image) {
          <img [src]="item().image" [alt]="altText()" loading="lazy" width="92" height="138" />
        } @else {
          <span class="initials" aria-hidden="true">{{ initials() }}</span>
        }
      </div>
      <div class="info">
        <p class="name">{{ item().name }}</p>
        @if (item().detail) {
          <p class="detail">{{ item().detail }}</p>
        }
        <app-rarity-bar [rarity]="item().rarity" />
      </div>
      @if (points() !== null) {
        <p class="points"><span class="num">+{{ points() }}</span><span class="unit">pts</span></p>
      }
    </article>
  `,
  styles: `
    :host { display: block; }
    .card {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      padding: 0.6rem;
      height: 100%;
      background: var(--bg-2);
      border: 1px solid var(--line);
      border-radius: var(--radius-sm);
    }
    .card.mine { background: var(--bg-3); border-color: rgb(229 25 46 / 55%); }
    .thumb {
      flex: 0 0 52px;
      aspect-ratio: 2 / 3;
      border-radius: 8px;
      overflow: hidden;
      background: var(--bg-4);
      display: grid;
      place-items: center;
    }
    .thumb.person { flex-basis: 52px; aspect-ratio: 1; border-radius: 50%; }
    img { width: 100%; height: 100%; object-fit: cover; }
    .initials { font-size: 0.85rem; font-weight: 600; color: var(--muted); }
    .info { flex: 1; min-width: 0; }
    .name { margin: 0; font-size: 0.92rem; font-weight: 500; line-height: 1.3; overflow-wrap: anywhere; }
    .detail {
      margin: 0 0 0.35rem;
      font-size: 0.78rem;
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .points { margin: 0; padding-right: 0.3rem; text-align: right; line-height: 1; }
    .num { display: block; font-size: 1.3rem; font-weight: 600; color: var(--text); }
    .unit { font-size: 0.7rem; color: var(--muted); }
  `,
})
export class AnswerCard {
  readonly item = input.required<Candidate>();
  readonly points = input<number | null>(null);
  readonly highlight = input(false);

  protected readonly initials = computed(() =>
    this.item()
      .name.split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join(''),
  );
  protected readonly altText = computed(() =>
    this.item().kind === 'movie' ? `Poster for ${this.item().name}` : `Photo of ${this.item().name}`,
  );
}
