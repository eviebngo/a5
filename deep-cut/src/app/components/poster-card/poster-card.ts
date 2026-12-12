import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArtService } from '../../core/art.service';
import { CuratedTopic, topicParams } from '../../core/topics';

/** A poster tile for a topic. Used in every row on Home and in "More like this" on the game screen. */
@Component({
  selector: 'app-poster-card',
  imports: [RouterLink],
  template: `
    <a class="card" [routerLink]="['/play']" [queryParams]="params()">
      <div class="poster" [class.skeleton]="!art()">
        @if (art()?.poster) {
          <img [src]="art()!.poster" alt="" loading="lazy" width="342" height="513" />
        } @else if (art()) {
          <span class="fallback" aria-hidden="true">{{ topic().label }}</span>
        }
      </div>
      <span class="title">{{ topic().label }}</span>
      <span class="sub">{{ topic().blurb }}</span>
    </a>
  `,
  styles: `
    :host { display: block; }
    .card { display: block; text-decoration: none; }
    .poster { transition: transform 0.2s ease, box-shadow 0.2s ease; }
    .card:hover .poster, .card:focus-visible .poster { transform: translateY(-3px); box-shadow: 0 12px 28px -10px rgb(0 0 0 / 80%); }
    .fallback {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: end start;
      padding: 0.8rem;
      font-weight: 600;
      line-height: 1.2;
      background: linear-gradient(160deg, var(--bg-4), var(--bg-2));
    }
    .title {
      display: block;
      margin-top: 0.55rem;
      font-size: 0.88rem;
      font-weight: 500;
      line-height: 1.3;
    }
    .sub {
      display: block;
      font-size: 0.75rem;
      color: var(--muted);
      line-height: 1.35;
    }
  `,
})
export class PosterCard {
  private artSvc = inject(ArtService);
  readonly topic = input.required<CuratedTopic>();
  protected readonly art = computed(() => this.artSvc.art()[this.artSvc.key(this.topic())]);
  protected readonly params = computed(() => topicParams(this.topic()));
}
