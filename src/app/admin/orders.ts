import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { EMPTY, Subject, catchError, debounceTime, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/http/api.service';
import { EmailNotificationService } from '../core/notifications/email-notification.service';
import { formatPhone, telLink, whatsappLink } from '../shared/phone';
import { ContentHeader } from '../shared/ui/content-header/content-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { ToastService } from '../shared/ui/toast/toast.service';
import { OrdersCountService } from './orders-count.service';

interface NamedItem {
  id: number;
  name: string;
}

interface Order {
  id: number;
  uuid: string | null;
  user: NamedItem & { email: string; phone?: string | null };
  cake_size: NamedItem;
  cake_flavor: NamedItem;
  cake_decoration: NamedItem | null;
  accompaniment: NamedItem | null;
  accompaniment_quantity: number | null;
  delivery: boolean;
  address: string | null;
  paid: boolean;
  paid_at: string | null;
  cancelled_at: string | null;
  active: boolean;
  contact_phone?: string | null;
  ready_at?: string | null;
}

interface OrderPage {
  items: Order[];
  total: number;
  page: number;
  page_size: number;
}

interface OrderStatus {
  id: number;
  uuid: string | null;
  paid: boolean;
  paid_at: string | null;
  cancelled_at: string;
  active: boolean;
}

type OrderAction = 'complete' | 'cancel';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNamedItem(value: unknown): value is NamedItem {
  return isRecord(value) && isId(value['id']) && typeof value['name'] === 'string';
}

function isDate(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
}

function isOptionalPhone(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function isOrder(value: unknown): value is Order {
  return isRecord(value) && isId(value['id']) &&
    (value['uuid'] === null || typeof value['uuid'] === 'string') &&
    isNamedItem(value['user']) && isRecord(value['user']) && typeof value['user']['email'] === 'string' &&
    isOptionalPhone(value['user']['phone']) && isOptionalPhone(value['contact_phone']) &&
    (value['ready_at'] === undefined || isDate(value['ready_at'])) &&
    isNamedItem(value['cake_size']) && isNamedItem(value['cake_flavor']) &&
    (value['cake_decoration'] === null || isNamedItem(value['cake_decoration'])) &&
    (value['accompaniment'] === null || isNamedItem(value['accompaniment'])) &&
    (value['accompaniment_quantity'] === null || isId(value['accompaniment_quantity'])) &&
    typeof value['delivery'] === 'boolean' && (value['address'] === null || typeof value['address'] === 'string') &&
    typeof value['paid'] === 'boolean' && isDate(value['paid_at']) &&
    isDate(value['cancelled_at']) && typeof value['active'] === 'boolean';
}

function isOrderPage(value: unknown): value is OrderPage {
  return isRecord(value) && Array.isArray(value['items']) && value['items'].every(isOrder) &&
    typeof value['total'] === 'number' && Number.isSafeInteger(value['total']) && value['total'] >= 0 &&
    isId(value['page']) && value['page'] <= 1000000 &&
    isId(value['page_size']) && value['page_size'] <= 100;
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return isRecord(value) && isId(value['id']) &&
    (value['uuid'] === null || typeof value['uuid'] === 'string') &&
    typeof value['paid'] === 'boolean' && isDate(value['paid_at']) &&
    typeof value['cancelled_at'] === 'string' && isDate(value['cancelled_at']) &&
    typeof value['active'] === 'boolean';
}

@Component({
  selector: 'app-orders',
  imports: [ContentHeader, DatePipe, NgIcon, ReactiveFormsModule, Spinner],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
})
export class Orders {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly count = inject(OrdersCountService);
  private readonly emailNotifications = inject(EmailNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly requests = new Subject<{ page: number; filter: string }>();

  protected readonly filter = new FormControl('', { nonNullable: true });
  protected readonly items = signal<Order[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(20);
  protected readonly loading = signal(false);
  protected readonly filterPending = signal(false);
  protected readonly error = signal('');
  protected readonly expanded = signal<Set<number>>(new Set());
  protected readonly selected = signal<Order | null>(null);
  protected readonly action = signal<OrderAction>('complete');
  protected readonly submitting = signal(false);
  protected readonly actionError = signal('');
  private requestedPage = 1;
  private appliedFilter = '';

  constructor() {
    this.requests.pipe(
      switchMap(({ page, filter }) => {
        const params: Record<string, string | number> = { page, page_size: this.pageSize() };
        if (filter) {
          params['filter'] = filter;
        }
        return this.api.get<unknown>('/admin/orders', { params }).pipe(
          catchError((error: unknown) => {
            this.loading.set(false);
            this.error.set(this.errorMessage(error, 'Não foi possível carregar os pedidos.'));
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((response) => {
      this.loading.set(false);
      if (!isOrderPage(response) || response.page !== this.requestedPage) {
        this.error.set('Não foi possível interpretar os pedidos recebidos.');
        return;
      }
      const lastPage = Math.max(1, Math.min(1000000, Math.ceil(response.total / response.page_size)));
      if (response.page > lastPage) {
        this.load(lastPage);
        return;
      }
      this.items.set(response.items);
      this.total.set(response.total);
      this.page.set(response.page);
      this.pageSize.set(response.page_size);
      this.expanded.set(new Set());
    });

    this.filter.valueChanges.pipe(
      tap(() => this.filterPending.set(true)),
      debounceTime(1000),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((value) => {
      this.filterPending.set(false);
      this.load(1, value.trim());
    });

    this.count.refresh();
    this.load(1, '');
  }

  protected load(page: number, filter = this.appliedFilter): void {
    this.requestedPage = page;
    this.appliedFilter = filter;
    this.error.set('');
    this.loading.set(true);
    this.requests.next({ page, filter });
  }

  protected retry(): void {
    this.load(this.requestedPage);
  }

  protected refresh(): void {
    this.count.refresh();
    this.load(this.requestedPage);
  }

  protected totalPages(): number {
    return Math.max(1, Math.min(1000000, Math.ceil(this.total() / this.pageSize())));
  }

  protected toggle(order: Order): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (next.has(order.id)) {
        next.delete(order.id);
      } else {
        next.add(order.id);
      }
      return next;
    });
  }

  protected openAction(event: Event, order: Order, action: OrderAction): void {
    event.stopPropagation();
    this.selected.set(order);
    this.action.set(action);
    this.actionError.set('');
    this.dialog().nativeElement.showModal();
  }

  protected closeAction(): void {
    if (!this.submitting()) {
      this.dialog().nativeElement.close();
    }
  }

  protected onCancel(event: Event): void {
    if (this.submitting()) {
      event.preventDefault();
    }
  }

  protected confirm(): void {
    const order = this.selected();
    if (!order || this.submitting()) {
      return;
    }
    this.actionError.set('');
    this.submitting.set(true);
    const completing = this.action() === 'complete';
    const request = completing
      ? this.api.delete<unknown>(`/admin/orders/${order.id}`)
      : this.api.post<unknown>(`/admin/orders/${order.id}/cancel`, null);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.submitting.set(false);
        if (!completing && (!isOrderStatus(response) || response.id !== order.id)) {
          this.actionError.set('Não foi possível confirmar o cancelamento recebido.');
          return;
        }
        this.dialog().nativeElement.close();
        if (completing) {
          this.toast.success('Pedido concluído.');
          this.emailNotifications
            .notify('order_ready', {
              to: order.user.email,
              orderId: order.id,
              orderCode: order.uuid,
              customerName: order.user.name,
            })
            .subscribe();
          this.refresh();
        } else if (isOrderStatus(response)) {
          this.emailNotifications
            .notify('order_cancelled', {
              to: order.user.email,
              orderId: order.id,
              orderCode: order.uuid,
              customerName: order.user.name,
            })
            .subscribe();
          this.items.update((items) => items.map((item) => item.id === order.id ? { ...item, ...response } : item));
          this.toast.success('Pedido cancelado.');
          if (!response.active || !response.paid) {
            this.refresh();
          }
        }
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.actionError.set(this.errorMessage(error, 'Não foi possível alterar o pedido.'));
      },
    });
  }

  /** Telefone de contato do pedido: o do checkout tem prioridade sobre o do cadastro. */
  protected contactPhone(order: Order): string | null {
    return order.contact_phone ?? order.user.phone ?? null;
  }

  protected contactPhoneLabel(order: Order): string {
    return formatPhone(this.contactPhone(order));
  }

  protected whatsappContactLink(order: Order): string | null {
    return whatsappLink(
      this.contactPhone(order),
      'Olá! Seu pedido na Confitto está pronto.',
    );
  }

  protected telContactLink(order: Order): string | null {
    return telLink(this.contactPhone(order));
  }

  protected isReady(order: Order): boolean {
    return Boolean(order.ready_at) && !order.cancelled_at;
  }

  protected refreshAfterFailure(): void {
    this.closeAction();
    this.refresh();
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && error.error && typeof error.error === 'object') {
      const detail: unknown = (error.error as { detail?: unknown }).detail;
      if (typeof detail === 'string' && detail.trim()) {
        return detail;
      }
    }
    return fallback;
  }
}
