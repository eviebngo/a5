import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { Settings } from './models';

const KEY = 'deep-cut.settings';

const prefersReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefersContrast = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-contrast: more)').matches;

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  timerSeconds: 30,
  reducedMotion: prefersReducedMotion(),
  highContrast: prefersContrast(),
  largeText: false,
  announceTimer: true,
};

/** Accessibility + gameplay preferences, persisted as JSON in localStorage and applied as classes on <html>. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private doc = inject(DOCUMENT);
  readonly settings = signal<Settings>(this.load());

  constructor() {
    effect(() => {
      const s = this.settings();
      localStorage.setItem(KEY, JSON.stringify(s));
      const root = this.doc.documentElement.classList;
      root.toggle('reduced-motion', s.reducedMotion);
      root.toggle('high-contrast', s.highContrast);
      root.toggle('large-text', s.largeText);
    });
  }

  private load(): Settings {
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  update(patch: Partial<Settings>): void {
    this.settings.update((s) => ({ ...s, ...patch }));
  }

  reset(): void {
    this.settings.set({ ...DEFAULT_SETTINGS, name: this.settings().name, reducedMotion: prefersReducedMotion(), highContrast: prefersContrast() });
  }
}
