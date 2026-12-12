import { Component, computed, input } from '@angular/core';
import { rarityLabel, shape } from '../../core/match';

/** A thin red progress bar (like "continue watching") showing how obscure an answer is, always paired with a text label. */
@Component({
  selector: 'app-rarity-bar',
  template: `
    <div class="wrap">
      <div class="track" role="meter" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="score()" [attr.aria-valuetext]="label() + ', rarity ' + score() + ' out of 100'" [attr.aria-label]="'Rarity'">
        <span class="fill" [style.width.%]="score()"></span>
      </div>
      <span class="label" aria-hidden="true">{{ label() }}</span>
    </div>
  `,
  styles: `
    .wrap { display: flex; align-items: center; gap: 0.6rem; }
    .track {
      flex: 1;
      min-width: 60px;
      height: 4px;
      border-radius: 4px;
      background: rgb(255 255 255 / 14%);
      overflow: hidden;
    }
    .fill { display: block; height: 100%; min-width: 6%; background: var(--accent); border-radius: 4px; }
    .label { font-size: 0.75rem; color: var(--muted); white-space: nowrap; }
  `,
})
export class RarityBar {
  readonly rarity = input.required<number>();
  protected readonly score = computed(() => Math.round(shape(this.rarity()) * 100));
  protected readonly label = computed(() => rarityLabel(this.rarity()));
}
