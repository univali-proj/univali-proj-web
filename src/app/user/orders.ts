import { DatePipe, DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';
import { EmailNotificationService } from '../core/notifications/email-notification.service';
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
  private readonly auth = inject(AuthService);
  private readonly emailNotifications = inject(EmailNotificationService);
  private readonly document = inject(DOCUMENT);

  protected readonly orders = createPaginatedResource('/checkout', isCheckoutOrder, 'Não foi possível carregar os pedidos.');
  protected readonly items = computed(() => this.orders.items().filter((order) => order.paid || !!order.cancelled_at));

  constructor() {
    // Issue #20: pedido pago ainda não notificado dispara order_paid uma
    // única vez (marca no localStorage). Com o e-mail desabilitado no
    // environment, nada é enviado, mas a marca evita backlog ao habilitar.
    effect(() => {
      const user = this.auth.user();
      for (const order of this.items()) {
        if (!order.paid || order.cancelled_at) {
          continue;
        }
        const key = `confitto_paid_notified_${order.id}`;
        try {
          const storage = this.document.defaultView?.localStorage;
          if (!storage || storage.getItem(key)) {
            continue;
          }
          storage.setItem(key, '1');
        } catch {
          continue;
        }
        this.emailNotifications
          .notify('order_paid', {
            to: user?.email,
            orderId: order.id,
            orderCode: order.uuid,
            customerName: user?.name,
          })
          .subscribe();
      }
    });
  }
}
