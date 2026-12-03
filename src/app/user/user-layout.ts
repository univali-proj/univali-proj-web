import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { MainLayout, SidebarItem } from '../shared/ui/main-layout/main-layout';

@Component({
  selector: 'app-user-layout',
  imports: [MainLayout, RouterOutlet],
  template: `
    <app-main-layout [items]="navigation()">
      <router-outlet />
    </app-main-layout>
  `,
})
export class UserLayout {
  private readonly auth = inject(AuthService);

  protected readonly navigation = computed<readonly SidebarItem[]>(() => {
    const items: SidebarItem[] = [
      { type: 'section', label: 'Principal' },
      { type: 'link', label: 'Carrinho', route: '/user/cart', icon: 'matShoppingCartRound' },
      { type: 'link', label: 'Pedidos', route: '/user/orders', icon: 'matAttachMoneyRound' },
      { type: 'section', label: 'Produtos' },
      { type: 'link', label: 'Faça um pedido', route: '/user/products', icon: 'matCakeRound' },
    ];
    if (this.auth.isAdmin()) {
      items.push(
        { type: 'section', label: 'Administrador' },
        { type: 'link', label: 'Dashboard', route: '/admin/dashboard', icon: 'matDashboardRound' },
      );
    }
    return items;
  });
}
