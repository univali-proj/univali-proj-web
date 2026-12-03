import { Component } from '@angular/core';
import { PageHeader } from '../shared/ui/page-header/page-header';

@Component({
  selector: 'app-user-orders',
  imports: [PageHeader],
  template: `<app-page-header title="Pedidos" description="Acompanhe seus pedidos." />`,
})
export class UserOrders {}
