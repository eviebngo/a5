import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="container page" style="text-align: center">
      <p class="muted">404</p>
      <h1 id="page-title" tabindex="-1">Page not found</h1>
      <p>That link doesn't go anywhere.</p>
      <a class="btn" routerLink="/">Back to home</a>
    </div>
  `,
})
export class NotFound {}
