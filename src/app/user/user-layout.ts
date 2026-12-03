import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MainLayout, SidebarItem } from '../shared/ui/main-layout/main-layout';

@Component({
  selector: 'app-user-layout',
  imports: [MainLayout, RouterOutlet],
  template: `
    <app-main-layout [items]="navigation">
      <router-outlet />
    </app-main-layout>
  `,
})
export class UserLayout {
  protected readonly navigation: readonly SidebarItem[] = [
    { type: 'section', label: 'Principal' },
    { type: 'link', label: 'Carrinho', route: '/user/cart', icon: 'matShoppingCartRound' },
    { type: 'link', label: 'Pedidos', route: '/user/orders', icon: 'matAttachMoneyRound' },
    { type: 'section', label: 'Produtos' },
    { type: 'link', label: 'Faça um pedido', route: '/user/products', icon: 'matCakeRound' },
  ];
}
