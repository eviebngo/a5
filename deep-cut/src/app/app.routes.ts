import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'Deep Cut · Movie trivia', loadComponent: () => import('./pages/home/home').then((m) => m.Home) },
  { path: 'search', title: 'Search · Deep Cut', loadComponent: () => import('./pages/search/search').then((m) => m.Search) },
  { path: 'play', title: 'Play · Deep Cut', loadComponent: () => import('./pages/play/play').then((m) => m.Play) },
  { path: 'results/:id', title: 'Results · Deep Cut', loadComponent: () => import('./pages/results/results').then((m) => m.Results) },
  { path: 'history', title: 'History · Deep Cut', loadComponent: () => import('./pages/history/history').then((m) => m.History) },
  { path: 'settings', title: 'Settings · Deep Cut', loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings) },
  { path: '**', title: 'Not found · Deep Cut', loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound) },
];
