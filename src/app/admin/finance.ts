import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { parse } from 'lossless-json';
import { EMPTY, Subject, catchError, debounceTime, finalize, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/http/api.service';
import { formatReais, parseReais, priceInputValue } from '../shared/currency';
import { ContentHeader } from '../shared/ui/content-header/content-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { ToastService } from '../shared/ui/toast/toast.service';

interface FinanceRecord {
  id: bigint;
  checkoutOrderId: bigint;
  checkoutOrderUuid: string;
  amount: bigint;
  refund: boolean;
}

interface FinancePage {
  items: FinanceRecord[];
  total: bigint;
  page: number;
  pageSize: number;
}

interface FinanceFilters {
  filter: string;
  from: string;
  to: string;
}

function filterParams(filters: FinanceFilters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.filter) {
    params['filter'] = filters.filter;
  }
  if (filters.from) {
    params['from'] = filters.from;
  }
  if (filters.to) {
    params['to'] = filters.to;
  }
  return params;
}

const MAX_AMOUNT = 9223372036854775807n;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown): bigint | null {
  if (typeof value === 'bigint') {
    return value;
  }
  return typeof value === 'number' && Number.isSafeInteger(value) ? BigInt(value) : null;
}

function parseJson(text: string): unknown {
  try {
    return parse(text, null, {
      parseNumber: (value) => /^-?\d+$/.test(value) ? BigInt(value) : Number(value),
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

function readRecord(value: unknown): FinanceRecord | null {
  if (!isObject(value)) {
    return null;
  }
  const id = integer(value['id']);
  const checkoutOrderId = integer(value['checkout_order_id']);
  const checkoutOrderUuid = value['checkout_order_uuid'];
  const amount = integer(value['amount']);
  const refund = value['refund'];
  if (
    id === null || id < 1n || checkoutOrderId === null || checkoutOrderId < 1n ||
    typeof checkoutOrderUuid !== 'string' || !checkoutOrderUuid.trim() ||
    amount === null || amount < 0n || amount > MAX_AMOUNT || typeof refund !== 'boolean' ||
    (refund && amount === 0n)
  ) {
    return null;
  }
  return { id, checkoutOrderId, checkoutOrderUuid, amount, refund };
}

function readPage(value: unknown): FinancePage | null {
  if (!isObject(value) || !Array.isArray(value['items'])) {
    return null;
  }
  const total = integer(value['total']);
  const page = integer(value['page']);
  const pageSize = integer(value['page_size']);
  if (
    total === null || total < 0n || page === null || page < 1n || page > 1000000n ||
    pageSize === null || pageSize < 1n || pageSize > 100n
  ) {
    return null;
  }
  const items: FinanceRecord[] = [];
  for (const item of value['items']) {
    const record = readRecord(item);
    if (!record) {
      return null;
    }
    items.push(record);
  }
  return { items, total, page: Number(page), pageSize: Number(pageSize) };
}

@Component({
  selector: 'app-finance',
  imports: [ContentHeader, NgIcon, ReactiveFormsModule, Spinner],
  templateUrl: './finance.html',
  styleUrls: ['./orders.css', './finance.css'],
})
export class Finance {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly requests = new Subject<{ page: number; filters: FinanceFilters }>();

  protected readonly filters = new FormGroup({
    filter: new FormControl('', { nonNullable: true }),
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
  });
  protected readonly filterPending = signal(false);
  protected readonly records = signal<FinanceRecord[]>([]);
  protected readonly zero = 0n;
  protected readonly one = 1n;
  protected readonly total = signal(0n);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(20);
  protected readonly loading = signal(false);
  protected readonly downloading = signal(false);
  protected readonly error = signal('');
  protected readonly selected = signal<FinanceRecord | null>(null);
  protected readonly amount = new FormControl('', { nonNullable: true });
  protected readonly amountError = signal('');
  protected readonly saveError = signal('');
  protected readonly uncertain = signal(false);
  protected readonly saving = signal(false);
  protected readonly formatReais = formatReais;
  private requestedPage = 1;
  private appliedFilters: FinanceFilters = { filter: '', from: '', to: '' };

  constructor() {
    this.requests.pipe(
      switchMap(({ page, filters }) => {
        const params = { ...filterParams(filters), page, page_size: this.pageSize() };
        return this.api.getText('/admin/finance-records', { params }).pipe(
          catchError((error: unknown) => {
            this.loading.set(false);
            this.error.set(this.errorMessage(error, 'Não foi possível carregar os registros financeiros.'));
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((text) => {
      this.loading.set(false);
      const response = readPage(parseJson(text));
      if (!response || response.page !== this.requestedPage) {
        this.error.set('Não foi possível interpretar os registros recebidos.');
        return;
      }
      const pages = (response.total + BigInt(response.pageSize) - 1n) / BigInt(response.pageSize);
      const lastPage = Number(pages > 1000000n ? 1000000n : (pages > 0n ? pages : 1n));
      if (response.page > lastPage) {
        this.load(lastPage);
        return;
      }
      this.records.set(response.items);
      this.total.set(response.total);
      this.page.set(response.page);
      this.pageSize.set(response.pageSize);
    });

    this.filters.valueChanges.pipe(
      tap(() => this.filterPending.set(true)),
      debounceTime(1000),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      const { filter, from, to } = this.filters.getRawValue();
      this.filterPending.set(false);
      this.appliedFilters = { filter: filter.trim(), from, to };
      this.load(1);
    });
    this.load(1);
  }

  protected load(page: number): void {
    this.requestedPage = page;
    this.loading.set(true);
    this.error.set('');
    this.requests.next({ page, filters: this.appliedFilters });
  }

  protected retry(): void {
    this.load(this.requestedPage);
  }

  protected download(): void {
    if (this.downloading() || this.filterPending() || this.loading()) {
      return;
    }
    this.downloading.set(true);
    this.api.getBlob('/admin/finance-records/download', {
      params: filterParams(this.appliedFilters),
      headers: { Accept: 'application/pdf' },
    }).pipe(
      finalize(() => this.downloading.set(false)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (pdf) => {
        if (pdf.type.split(';')[0].trim().toLowerCase() !== 'application/pdf' || pdf.size === 0) {
          this.toast.error('Não foi possível interpretar o PDF recebido.');
          return;
        }
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'registros-financeiros.pdf';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      },
      error: () => this.toast.error('Não foi possível baixar o relatório financeiro.'),
    });
  }

  protected totalPages(): number {
    const pages = (this.total() + BigInt(this.pageSize()) - 1n) / BigInt(this.pageSize());
    return Number(pages > 1000000n ? 1000000n : (pages > 0n ? pages : 1n));
  }

  protected openRefund(record: FinanceRecord): void {
    this.selected.set(record);
    this.amount.setValue(priceInputValue(record.amount));
    this.amountError.set('');
    this.saveError.set('');
    this.uncertain.set(false);
    this.dialog().nativeElement.showModal();
  }

  protected closeRefund(): void {
    if (!this.saving()) {
      this.dialog().nativeElement.close();
    }
  }

  protected onCancel(event: Event): void {
    if (this.saving()) {
      event.preventDefault();
    }
  }

  protected save(): void {
    const record = this.selected();
    if (!record || record.refund || this.saving() || this.uncertain()) {
      return;
    }
    const amount = parseReais(this.amount.value);
    if (amount === null || amount <= 0n || amount > MAX_AMOUNT || amount > record.amount) {
      this.amountError.set(`Informe um valor maior que zero e até ${formatReais(record.amount)}.`);
      return;
    }
    this.amountError.set('');
    this.saveError.set('');
    this.saving.set(true);
    this.api.postText(`/admin/orders/${record.checkoutOrderId}/refund`, `{"amount":${amount}}`, {
      headers: { 'Content-Type': 'application/json' },
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (text) => {
        this.saving.set(false);
        const response = readRecord(parseJson(text));
        if (
          !response || !response.refund || response.checkoutOrderId !== record.checkoutOrderId ||
          response.checkoutOrderUuid !== record.checkoutOrderUuid ||
          response.id === record.id || response.amount !== amount
        ) {
          this.uncertain.set(true);
          this.saveError.set('Não foi possível confirmar o registro recebido.');
          return;
        }
        this.dialog().nativeElement.close();
        this.toast.success('Reembolso registrado.');
        this.load(1);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.uncertain.set(!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500);
        this.saveError.set(this.errorMessage(error, 'Não foi possível registrar o reembolso.'));
      },
    });
  }

  protected refreshAfterFailure(): void {
    this.closeRefund();
    this.load(1);
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      let body: unknown = error.error;
      if (typeof body === 'string') {
        body = parseJson(body);
      }
      if (isObject(body) && typeof body['detail'] === 'string' && body['detail'].trim()) {
        return body['detail'];
      }
    }
    return fallback;
  }
}
