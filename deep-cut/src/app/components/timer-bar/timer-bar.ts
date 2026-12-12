import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';

/** Countdown pill + shrinking bar. Screen-reader updates are announced by the Play page instead. */
@Component({
  selector: 'app-timer-bar',
  imports: [Icon],
  template: `
    <div class="timer" [class.low]="low()" aria-hidden="true">
      <span class="pill"><app-icon name="clock" [size]="16" /> 0:{{ remaining() < 10 ? '0' : '' }}{{ remaining() }}</span>
      <span class="track"><span class="fill" [style.width.%]="pct()"></span></span>
    </div>
  `,
  styles: `
    .timer { display: flex; align-items: center; gap: 0.75rem; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      min-width: 76px;
      padding: 0.3rem 0.7rem;
      font-size: 0.85rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      background: var(--bg-3);
      border-radius: 999px;
    }
    .track { flex: 1; height: 4px; border-radius: 4px; background: var(--bg-3); overflow: hidden; }
    .fill { display: block; height: 100%; background: var(--text); transition: width 1s linear; }
    .low .pill { color: #fff; background: var(--accent); }
    .low .fill { background: var(--accent); }
  `,
})
export class TimerBar {
  readonly remaining = input.required<number>();
  readonly total = input.required<number>();
  protected readonly pct = computed(() => (this.total() ? (this.remaining() / this.total()) * 100 : 100));
  protected readonly low = computed(() => this.remaining() <= 5);
}
