import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Spinner } from '../shared/ui/spinner/spinner';
import { PageHeader } from '../shared/ui/page-header/page-header';
import { isCheckoutOrder } from './checkout';
import { createPaginatedResource } from './paginated-resource';
import { UserPagination } from './pagination';
import { PaymentService, requestError } from './payment.service';

@Component({
  selector: 'app-cart',
  imports: [PageHeader, Spinner, UserPagination],
  templateUrl: './cart.html',
  styleUrl: './user-pages.css',
})
export class Cart {
  private readonly payment = inject(PaymentService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly orders = createPaginatedResource('/checkout', isCheckoutOrder, 'Não foi possível carregar o carrinho.');
  protected readonly items = computed(() => this.orders.items().filter((order) => !order.paid && !order.cancelled_at));
  protected readonly payingId = signal<number | null>(null);
  protected readonly paymentError = signal('');
  protected readonly failedPaymentId = signal<number | null>(null);

  protected pay(orderId: number): void {
    if (this.payingId() !== null) return;
    this.payingId.set(orderId);
    this.paymentError.set('');
    this.failedPaymentId.set(null);
    this.payment.start(orderId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: (error: unknown) => {
        this.payingId.set(null);
        this.failedPaymentId.set(orderId);
        this.paymentError.set(requestError(error, 'Não foi possível iniciar o pagamento.'));
      },
    });
  }
}
