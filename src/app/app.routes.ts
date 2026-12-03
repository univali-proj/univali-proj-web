import { Routes } from '@angular/router';
import { isMobile } from 'is-mobile';
import { authGuard } from './core/auth/auth.guard';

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
    path: 'admin',
    loadComponent: () => import('./admin/admin-layout').then((module) => module.AdminLayout),
    canActivateChild: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./admin/dashboard').then((module) => module.Dashboard),
        title: 'Painel administrativo | Confitto',
      },
      {
        path: 'orders',
        loadComponent: () => import('./admin/orders').then((module) => module.Orders),
        title: 'Pedidos | Confitto',
      },
      {
        path: 'finance',
        loadComponent: () => import('./admin/finance').then((module) => module.Finance),
        title: 'Financeiro | Confitto',
      },
      {
        path: 'cakes',
        loadComponent: () => import('./admin/cakes').then((module) => module.Cakes),
        title: 'Bolos | Confitto',
      },
      {
        path: 'decorations',
        loadComponent: () => import('./admin/decorations').then((module) => module.Decorations),
        title: 'Decorações | Confitto',
      },
      {
        path: 'accompaniments',
        loadComponent: () => import('./admin/accompaniments').then((module) => module.Accompaniments),
        title: 'Acompanhamentos | Confitto',
      },
    ],
  },
];
