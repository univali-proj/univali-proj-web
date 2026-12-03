import { Component, computed } from '@angular/core';
import { Spinner } from '../shared/ui/spinner/spinner';
import { PageHeader } from '../shared/ui/page-header/page-header';
import { isCheckoutOrder } from './checkout';
import { createPaginatedResource } from './paginated-resource';
import { UserPagination } from './pagination';

@Component({
  selector: 'app-cart',
  imports: [PageHeader, Spinner, UserPagination],
  templateUrl: './cart.html',
  styleUrl: './user-pages.css',
})
export class Cart {
  protected readonly orders = createPaginatedResource('/checkout', isCheckoutOrder, 'Não foi possível carregar o carrinho.');
  protected readonly items = computed(() => this.orders.items().filter((order) => !order.paid && !order.cancelled_at));
}
