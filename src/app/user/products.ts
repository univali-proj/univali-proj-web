import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { ApiService } from '../core/http/api.service';
import { formatReais } from '../shared/currency';
import { isValidBrazilianPhone, normalizePhone } from '../shared/phone';
import { PageHeader } from '../shared/ui/page-header/page-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { isCheckoutOrder } from './checkout';
import { CheckoutDraftService, DraftItem } from './checkout-draft.service';
import { createPaginatedResource, isPositiveInteger, isRecord } from './paginated-resource';
import { UserPagination } from './pagination';
import { PaymentService, requestError } from './payment.service';

interface CatalogItem extends DraftItem {
  active: boolean;
  price: number | bigint | null;
}

function isCatalogItem(value: unknown): value is CatalogItem {
  return isRecord(value) && isPositiveInteger(value['id']) && value['id'] <= 2147483647 &&
    typeof value['name'] === 'string' && typeof value['active'] === 'boolean' &&
    (value['price'] === null ||
      (typeof value['price'] === 'number' && Number.isSafeInteger(value['price']) && value['price'] >= 0) ||
      (typeof value['price'] === 'bigint' && value['price'] >= 0n));
}

@Component({
  selector: 'app-user-products',
  imports: [PageHeader, Spinner, UserPagination],
  templateUrl: './products.html',
  styleUrls: ['./user-pages.css', './products.css'],
})
export class UserProducts {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly payment = inject(PaymentService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadingDialog = viewChild.required<ElementRef<HTMLDialogElement>>('loadingDialog');
  private readonly paymentDialog = viewChild.required<ElementRef<HTMLDialogElement>>('paymentDialog');
  protected readonly cache = inject(CheckoutDraftService);
  protected readonly draft = this.cache.draft;
  protected readonly sizes = createPaginatedResource('/cake-sizes', isCatalogItem, 'Não foi possível carregar os tamanhos.');
  protected readonly flavors = createPaginatedResource('/cake-flavors', isCatalogItem, 'Não foi possível carregar os sabores.');
  protected readonly decorations = createPaginatedResource('/cake-decorations', isCatalogItem, 'Não foi possível carregar as decorações.');
  protected readonly accompaniments = createPaginatedResource('/accompaniments', isCatalogItem, 'Não foi possível carregar os acompanhamentos.');
  protected readonly steps = ['Tamanho', 'Sabor', 'Decoração', 'Acompanhamento', 'Entrega'];
  protected readonly submitting = signal(false);
  protected readonly paying = signal(false);
  protected readonly formError = signal('');
  protected readonly paymentError = signal('');
  protected readonly createdId = signal<number | null>(null);
  protected readonly identityError = signal('');
  protected readonly maxStep = computed(() => {
    const draft = this.draft();
    if (!draft.size) return 0;
    if (!draft.flavor) return 1;
    if (!draft.decorationSelected) return 2;
    if (!draft.accompanimentSelected) return 3;
    return 4;
  });
  protected readonly resource = computed(() => {
    switch (this.draft().step) {
      case 0: return this.sizes;
      case 1: return this.flavors;
      case 2: return this.decorations;
      default: return this.accompaniments;
    }
  });

  constructor() {
    const userId = this.auth.user()?.id;
    if (!isPositiveInteger(userId)) {
      this.identityError.set('Não foi possível identificar sua conta. Entre novamente para criar um pedido.');
      return;
    }
    this.cache.initialize(userId);
    // Pré-preenche o telefone de contato com o do cadastro, se houver (issue #18).
    const accountPhone = this.auth.user()?.phone;
    if (!this.draft().contactPhone && accountPhone) {
      this.cache.update({ contactPhone: accountPhone });
    }
    if (this.draft().step > this.maxStep()) {
      this.cache.update({ step: this.maxStep() });
    }
  }

  protected formatPrice(price: number | bigint): string {
    return formatReais(BigInt(price));
  }

  protected goToStep(step: number): void {
    if (step >= 0 && step <= this.maxStep() && !this.submitting()) {
      this.formError.set('');
      this.cache.update({ step });
    }
  }

  protected selectedId(): number | null {
    const draft = this.draft();
    return [draft.size, draft.flavor, draft.decoration, draft.accompaniment][draft.step]?.id ?? null;
  }

  protected select(item: CatalogItem): void {
    const step = this.draft().step;
    if (!item.active || (step !== 1 && item.price === null)) {
      return;
    }
    const selection = { id: item.id, name: item.name };
    if (step === 0) this.cache.update({ size: selection, step: 1 });
    if (step === 1) this.cache.update({ flavor: selection, step: 2 });
    if (step === 2) this.cache.update({ decoration: selection, decorationSelected: true, step: 3 });
    if (step === 3) {
      this.cache.update({
        accompaniment: selection, accompanimentSelected: true,
        quantity: this.draft().accompaniment?.id === item.id ? this.draft().quantity : '1', step: 4,
      });
    }
  }

  protected selectNone(): void {
    if (this.draft().step === 2) {
      this.cache.update({ decoration: null, decorationSelected: true, step: 3 });
    } else if (this.draft().step === 3) {
      this.cache.update({ accompaniment: null, accompanimentSelected: true, quantity: '1', step: 4 });
    }
  }

  protected updateDelivery(delivery: boolean): void {
    this.formError.set('');
    this.cache.update({ delivery });
  }

  protected updateAddress(address: string): void {
    this.formError.set('');
    this.cache.update({ address });
  }

  protected updateContactPhone(contactPhone: string): void {
    this.formError.set('');
    this.cache.update({ contactPhone });
  }

  protected updateQuantity(quantity: string): void {
    this.formError.set('');
    this.cache.update({ quantity });
  }

  protected create(): void {
    const draft = this.draft();
    if (this.submitting() || draft.uncertain || this.identityError()) return;
    if (!draft.size || !draft.flavor || !draft.decorationSelected || !draft.accompanimentSelected) {
      this.formError.set('Complete as etapas anteriores antes de adicionar ao carrinho.');
      return;
    }
    const quantity = Number(draft.quantity);
    if (draft.accompaniment && (!/^\d+$/.test(draft.quantity) || !isPositiveInteger(quantity) || quantity > 2147483647)) {
      this.formError.set('Informe uma quantidade de acompanhamento entre 1 e 2147483647.');
      return;
    }
    const address = draft.address.trim();
    if (draft.delivery && !address) {
      this.formError.set('Informe o endereço para entrega.');
      return;
    }
    const contactPhone = draft.contactPhone.trim();
    if (contactPhone && !isValidBrazilianPhone(contactPhone)) {
      this.formError.set('Informe um telefone de contato válido com DDD, ou deixe o campo vazio.');
      return;
    }
    const normalizedContactPhone = contactPhone ? normalizePhone(contactPhone) : null;
    const payload = {
      cake_size_id: draft.size.id,
      cake_flavor_id: draft.flavor.id,
      cake_decoration_id: draft.decoration?.id ?? null,
      accompaniment_id: draft.accompaniment?.id ?? null,
      accompaniment_quantity: draft.accompaniment ? quantity : null,
      delivery: draft.delivery,
      address: draft.delivery ? address : null,
      // Só envia contact_phone se preenchido (issue #18).
      ...(normalizedContactPhone ? { contact_phone: normalizedContactPhone } : {}),
    };
    this.formError.set('');
    this.cache.update({ uncertain: true });
    this.submitting.set(true);
    this.loadingDialog().nativeElement.showModal();
    this.api.post<unknown>('/checkout', payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.loadingDialog().nativeElement.close();
        if (
          !isCheckoutOrder(response) || !response.active || response.paid || response.cancelled_at !== null ||
          response.cake_size.id !== payload.cake_size_id || response.cake_flavor.id !== payload.cake_flavor_id ||
          (response.cake_decoration?.id ?? null) !== payload.cake_decoration_id ||
          (response.accompaniment?.id ?? null) !== payload.accompaniment_id ||
          response.accompaniment_quantity !== payload.accompaniment_quantity ||
          response.delivery !== payload.delivery || response.address !== payload.address
        ) {
          this.formError.set('Não foi possível confirmar a criação do pedido.');
          return;
        }
        this.createdId.set(response.id);
        this.cache.reset();
        this.paymentError.set('');
        this.paymentDialog().nativeElement.showModal();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.loadingDialog().nativeElement.close();
        if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500 && error.status !== 408) {
          this.cache.update({ uncertain: false });
        }
        this.formError.set(requestError(error, 'Não foi possível adicionar o pedido ao carrinho.'));
      },
    });
  }

  protected confirmChecked(): void {
    this.cache.update({ uncertain: false });
    this.formError.set('');
  }

  protected pay(): void {
    const id = this.createdId();
    if (id === null || this.paying()) return;
    this.paying.set(true);
    this.paymentError.set('');
    this.payment.start(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: (error: unknown) => {
        this.paying.set(false);
        this.paymentError.set(requestError(error, 'Não foi possível iniciar o pagamento.'));
      },
    });
  }

  protected later(): void {
    if (this.paying()) return;
    this.paymentDialog().nativeElement.close();
    void this.router.navigate(['/user/cart']);
  }

  protected onPaymentCancel(event: Event): void {
    event.preventDefault();
    this.later();
  }

  protected openCart(): void {
    void this.router.navigate(['/user/cart']);
  }
}
