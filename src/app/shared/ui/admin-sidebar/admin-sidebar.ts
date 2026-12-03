import { Component, inject, Signal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiService } from '../../../core/http/api.service';
import type { ICONS } from '../icons';
import { Spinner } from '../spinner/spinner';
import { ToastService } from '../toast/toast.service';

interface SidebarLink {
  label: string;
  route: string;
  icon: keyof typeof ICONS;
  badge: boolean;
  badgeLabel?: Signal<string | number | null | undefined>;
}

interface SidebarSection {
  label: string;
  links: SidebarLink[];
}

@Component({
  selector: 'app-admin-sidebar',
  imports: [NgIcon, RouterLink, RouterLinkActive, Spinner],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css',
})
export class AdminSidebar {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly ordersCount = signal<number | 'Erro' | null>(null);

  protected readonly sections: SidebarSection[] = [
    {
      label: 'Principal',
      links: [
        { label: 'Dashboard', route: '/admin/dashboard', icon: 'matDashboardRound', badge: false },
        { label: 'Pedidos', route: '/admin/orders', icon: 'matReceiptLongRound', badge: true, badgeLabel: this.ordersCount },
      ],
    },
    {
      label: 'Produtos',
      links: [
        { label: 'Bolos', route: '/admin/cakes', icon: 'matCakeRound', badge: false },
        { label: 'Decorações', route: '/admin/decorations', icon: 'matCelebrationRound', badge: false },
        { label: 'Acompanhamentos', route: '/admin/accompaniments', icon: 'matCookieRound', badge: false },
      ],
    },
  ];

  constructor() {
    this.api.get<unknown>('/admin/orders/count').pipe(takeUntilDestroyed()).subscribe({
      next: (response) => {
        if (
          typeof response === 'object' && response !== null && 'count' in response &&
          typeof response.count === 'number' && Number.isSafeInteger(response.count) && response.count >= 0
        ) {
          this.ordersCount.set(response.count);
        } else {
          this.showOrdersCountError();
        }
      },
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse && error.status === 401 && !this.auth.isAuthenticated())) {
          this.showOrdersCountError();
        }
      },
    });
  }

  private showOrdersCountError(): void {
    this.ordersCount.set('Erro');
    this.toast.error('Não foi possível carregar a quantidade de pedidos.');
  }
}
import { HttpErrorResponse } from '@angular/common/http';
