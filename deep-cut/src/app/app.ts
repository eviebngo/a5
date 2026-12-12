import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { SiteHeader } from './components/site-header/site-header';
import { SiteFooter } from './components/site-footer/site-footer';
import { SettingsService } from './core/settings.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  template: `
    <a class="skip-link" href="#main" (click)="skipToMain($event)">Skip to main content</a>
    <app-site-header />
    <main id="main" tabindex="-1">
      <router-outlet />
    </main>
    <app-site-footer />
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    main { flex: 1; outline: none; }
  `,
})
export class App {
  constructor() {
    // Load saved accessibility settings before the first page renders.
    inject(SettingsService);

    // Single-page apps don't move focus on navigation, so screen-reader users would be left on the old link.
    // After each route change, move focus to the new page's heading (which also announces the page).
    let first = true;
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        if (first) return void (first = false);
        setTimeout(() => (document.getElementById('page-title') ?? document.getElementById('main'))?.focus({ preventScroll: true }), 50);
      });
  }

  skipToMain(e: Event) {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }
}
