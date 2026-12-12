import { Component } from '@angular/core';

/** Footer on every page, including the TMDB attribution their API terms require. */
@Component({
  selector: 'app-site-footer',
  template: `
    <footer>
      <div class="container inner">
        <p>
          Movie data and images from
          <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">TMDB<span class="visually-hidden"> (opens in a new tab)</span></a>.
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
        <p>Deep Cut · IN4MATX 133 · UC Irvine</p>
      </div>
    </footer>
  `,
  styles: `
    footer { border-top: 1px solid var(--line); }
    .inner {
      padding-block: 1.25rem;
      font-size: 0.78rem;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem 2rem;
    }
    p { margin: 0; }
    a { color: var(--text); }
    @media (max-width: 720px) {
      footer { padding-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); }
    }
  `,
})
export class SiteFooter {}
