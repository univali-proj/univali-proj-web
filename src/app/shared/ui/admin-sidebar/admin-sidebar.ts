import { Component, inject, Signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { OrdersCountService } from '../../../admin/orders-count.service';
import type { ICONS } from '../icons';
import { Spinner } from '../spinner/spinner';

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
  private readonly ordersCount = inject(OrdersCountService);

  protected readonly sections: SidebarSection[] = [
    {
      label: 'Principal',
      links: [
        { label: 'Dashboard', route: '/admin/dashboard', icon: 'matDashboardRound', badge: false },
        { label: 'Pedidos', route: '/admin/orders', icon: 'matReceiptLongRound', badge: true, badgeLabel: this.ordersCount.count },
        { label: 'Financeiro', route: '/admin/finance', icon: 'matAccountBalanceWalletRound', badge: false },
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
    {
      label: 'Usuário',
      links: [
        { label: 'Principal', route: '/user/cart', icon: 'matHomeRound', badge: false },
      ],
    },
  ];

  constructor() {
    this.ordersCount.refresh();
  }
}
