import { Routes } from '@angular/router';
import { isMobile } from 'is-mobile';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    // Carrega a versão mobile ou desktop da página inicial conforme o aparelho
    loadComponent: () =>
      isMobile()
        ? import('./landing/landing-mobile').then((module) => module.LandingMobile)
        : import('./landing/landing').then((module) => module.Landing),
    title: 'Confitto',
  },
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((module) => module.Login),
    title: 'Entrar | Confitto',
  },
  {
    path: 'admin/dashboard',
    loadComponent: () => import('./admin/dashboard').then((module) => module.Dashboard),
    title: 'Painel administrativo | Confitto',
  },
];
