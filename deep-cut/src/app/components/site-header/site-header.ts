import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon, IconName } from '../icon/icon';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  exact?: boolean;
}

/**
 * App navigation on every page. On wide screens it's a top bar; on phones the links
 * move into a bottom tab bar within thumb reach (Apple/Google HIG pattern).
 */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `
    <header class="top">
      <div class="container bar">
        <a routerLink="/" class="logo" aria-label="Deep Cut, home">
          <span class="mark" aria-hidden="true"><app-icon name="play" [size]="14" [filled]="true" [stroke]="0" /></span>
          <span>deep cut</span>
        </a>
        <nav aria-label="Main" class="nav">
          <ul>
            @for (n of nav; track n.path) {
              <li>
                <a
                  [routerLink]="n.path"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: !!n.exact }"
                  ariaCurrentWhenActive="page"
                >
                  <app-icon [name]="n.icon" [size]="20" />
                  <span>{{ n.label }}</span>
                </a>
              </li>
            }
          </ul>
        </nav>
      </div>
    </header>
  `,
  styles: `
    .top {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgb(15 10 20 / 82%);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--line);
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 64px;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      font-weight: 600;
      font-size: 1.15rem;
      letter-spacing: -0.02em;
      text-decoration: none;
    }
    .mark {
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--accent);
      color: #fff;
      padding-left: 2px;
    }
    ul {
      display: flex;
      gap: 0.25rem;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .nav a {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      min-height: 44px;
      padding: 0.4rem 0.9rem;
      font-size: 0.9rem;
      color: var(--muted);
      text-decoration: none;
      border-radius: 10px;
    }
    .nav a:hover { color: var(--text); background: var(--bg-3); }
    .nav a.active { color: var(--text); }
    .nav a.active app-icon { color: var(--accent); }

    /* Phones: fixed bottom tab bar, icon over label. */
    @media (max-width: 720px) {
      /* backdrop-filter would make the fixed tab bar position relative to the header, so drop it here. */
      .top { backdrop-filter: none; background: var(--bg); }
      .bar { min-height: 56px; }
      .nav {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 30;
        height: calc(var(--nav-h) + env(safe-area-inset-bottom));
        padding-bottom: env(safe-area-inset-bottom);
        background: rgb(23 17 30 / 94%);
        backdrop-filter: blur(14px);
        border-top: 1px solid var(--line);
      }
      ul { height: 100%; justify-content: space-around; }
      li { flex: 1; }
      .nav a {
        flex-direction: column;
        justify-content: center;
        gap: 0.15rem;
        width: 100%;
        height: 100%;
        font-size: 0.7rem;
        border-radius: 0;
      }
      .nav a:hover { background: none; }
    }
  `,
})
export class SiteHeader {
  protected readonly nav: NavItem[] = [
    { path: '/', label: 'Home', icon: 'home', exact: true },
    { path: '/search', label: 'Search', icon: 'search' },
    { path: '/history', label: 'History', icon: 'history' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
  ];
}
