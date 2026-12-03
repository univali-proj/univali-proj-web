import { DatePipe } from '@angular/common';
import { Component, computed } from '@angular/core';
import { PageHeader } from '../shared/ui/page-header/page-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { isCheckoutOrder } from './checkout';
import { createPaginatedResource } from './paginated-resource';
import { UserPagination } from './pagination';

@Component({
  selector: 'app-user-orders',
  imports: [DatePipe, PageHeader, Spinner, UserPagination],
  templateUrl: './orders.html',
  styleUrl: './user-pages.css',
})
export class UserOrders {
  protected readonly orders = createPaginatedResource('/checkout', isCheckoutOrder, 'Não foi possível carregar os pedidos.');
  protected readonly items = computed(() => this.orders.items().filter((order) => order.paid || !!order.cancelled_at));
}
