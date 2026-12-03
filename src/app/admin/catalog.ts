import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, input, OnInit, signal, viewChild, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { ApiService } from '../core/http/api.service';
import { ContentHeader } from '../shared/ui/content-header/content-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { ToastService } from '../shared/ui/toast/toast.service';

type CatalogKind = 'flavor' | 'size' | 'decoration' | 'accompaniment';

interface CatalogItem {
  id: number;
  name: string;
  active: boolean;
  price: number | null;
}

interface CatalogPage {
  items: CatalogItem[];
  total: number;
  page: number;
  page_size: number;
}

interface TableState {
  items: CatalogItem[];
  total: number;
  page: number;
  requestedPage: number;
  pageSize: number;
  loading: boolean;
  error: string;
  actionError: string;
  pendingId: number | null;
}

interface CatalogTable {
  kind: CatalogKind;
  title: string;
  singular: string;
  description: string;
  endpoint: string;
  state: WritableSignal<TableState>;
}

function isCatalogItem(value: unknown): value is CatalogItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return typeof item['id'] === 'number' && Number.isSafeInteger(item['id']) && item['id'] > 0 &&
    typeof item['name'] === 'string' && typeof item['active'] === 'boolean' &&
    (item['price'] === null ||
      (typeof item['price'] === 'number' && Number.isSafeInteger(item['price']) && item['price'] >= 0));
}

function isCatalogPage(value: unknown): value is CatalogPage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const page = value as Record<string, unknown>;
  return Array.isArray(page['items']) && page['items'].every(isCatalogItem) &&
    typeof page['total'] === 'number' && Number.isSafeInteger(page['total']) && page['total'] >= 0 &&
    typeof page['page'] === 'number' && Number.isSafeInteger(page['page']) && page['page'] >= 1 && page['page'] <= 1000000 &&
    typeof page['page_size'] === 'number' && Number.isSafeInteger(page['page_size']) &&
    page['page_size'] >= 1 && page['page_size'] <= 100;
}

function parsePrice(value: string): number | null {
  const input = value.trim();
  let normalized = input;
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(input)) {
    normalized = input.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+(?:[,.]\d{1,2})?$/.test(input)) {
    normalized = input.replace(',', '.');
  } else {
    return null;
  }

  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 2147483647 ? cents : null;
}

function createTableState(): TableState {
  return {
    items: [], total: 0, page: 1, requestedPage: 1, pageSize: 20,
    loading: false, error: '', actionError: '', pendingId: null,
  };
}

@Component({
  selector: 'app-catalog',
  imports: [ContentHeader, NgIcon, ReactiveFormsModule, Spinner],
  templateUrl: './catalog.html',
  styleUrl: './catalog.css',
})
export class Catalog implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  readonly mode = input.required<'cakes' | 'decorations' | 'accompaniments'>();
  protected tables: CatalogTable[] = [];
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    price: new FormControl('', { nonNullable: true }),
  });
  protected readonly modalTable = signal<CatalogTable | null>(null);
  protected readonly editing = signal<CatalogItem | null>(null);
  protected readonly saving = signal(false);
  protected readonly nameError = signal('');
  protected readonly priceError = signal('');
  protected readonly saveError = signal('');

  ngOnInit(): void {
    if (this.mode() === 'cakes') {
      this.tables = [
        { kind: 'flavor', title: 'Sabores', singular: 'sabor', description: 'Sabores disponíveis para os bolos.', endpoint: '/admin/cake-flavors', state: signal(createTableState()) },
        { kind: 'size', title: 'Tamanhos', singular: 'tamanho', description: 'Tamanhos e preços dos bolos.', endpoint: '/admin/cake-sizes', state: signal(createTableState()) },
      ];
    } else if (this.mode() === 'decorations') {
      this.tables = [
        { kind: 'decoration', title: 'Decorações', singular: 'decoração', description: 'Decorações e preços disponíveis para os bolos.', endpoint: '/admin/cake-decorations', state: signal(createTableState()) },
      ];
    } else {
      this.tables = [
        { kind: 'accompaniment', title: 'Acompanhamentos', singular: 'acompanhamento', description: 'Acompanhamentos e preços unitários disponíveis.', endpoint: '/admin/accompaniments', state: signal(createTableState()) },
      ];
    }
    for (const table of this.tables) {
      this.load(table, 1);
    }
  }

  protected load(table: CatalogTable, page: number): void {
    if (table.state().loading || table.state().pendingId !== null) {
      return;
    }

    table.state.update((state) => ({ ...state, loading: true, error: '', actionError: '', requestedPage: page }));
    this.api.get<unknown>(table.endpoint, { params: { page, page_size: table.state().pageSize } })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!isCatalogPage(response)) {
            table.state.update((state) => ({
              ...state, loading: false, error: 'Não foi possível interpretar os dados recebidos.',
            }));
            return;
          }
          table.state.update((state) => ({
            ...state, items: response.items, total: response.total, page: response.page,
            pageSize: response.page_size, loading: false,
          }));
        },
        error: (error: unknown) => table.state.update((state) => ({
          ...state, loading: false, error: this.errorMessage(error, 'Não foi possível carregar os dados.'),
        })),
      });
  }

  protected totalPages(state: TableState): number {
    return Math.max(1, Math.min(1000000, Math.ceil(state.total / state.pageSize)));
  }

  protected formatPrice(price: number | null): string {
    return price === null ? 'Não informado' : this.currency.format(price / 100);
  }

  protected openForm(table: CatalogTable, item: CatalogItem | null = null): void {
    this.modalTable.set(table);
    this.editing.set(item);
    this.nameError.set('');
    this.priceError.set('');
    this.saveError.set('');
    const price = item?.price;
    this.form.reset({
      name: item?.name ?? '',
      price: price === null || price === undefined ? '' : `${Math.floor(price / 100)},${String(price % 100).padStart(2, '0')}`,
    });
    this.dialog().nativeElement.showModal();
  }

  protected closeForm(): void {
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
    const table = this.modalTable();
    if (!table || this.saving()) {
      return;
    }

    const item = this.editing();
    const name = this.form.controls.name.value.trim();
    const priceInput = this.form.controls.price.value.trim();
    const price = priceInput ? parsePrice(priceInput) : null;
    this.nameError.set(!name || name.length > 255 ? 'Informe um nome com até 255 caracteres.' : '');
    this.priceError.set(
      table.kind !== 'flavor' && ((item === null && !priceInput) || (priceInput && price === null))
        ? 'Informe um preço válido entre R$ 0,00 e R$ 21.474.836,47.'
        : '',
    );
    this.saveError.set('');
    if (this.nameError() || this.priceError()) {
      return;
    }

    const payload: { name?: string; price?: number } = {};
    if (!item || name !== item.name) {
      payload.name = name;
    }
    if (table.kind !== 'flavor' && price !== null && (!item || price !== item.price)) {
      payload.price = price;
    }
    if (item && Object.keys(payload).length === 0) {
      this.closeForm();
      return;
    }

    this.saving.set(true);
    const request = item
      ? this.api.put<unknown>(`${table.endpoint}/${item.id}`, payload)
      : this.api.post<unknown>(table.endpoint, payload);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (
          !isCatalogItem(response) || (item !== null && response.id !== item.id) ||
          response.name !== name || (payload.price !== undefined && response.price !== payload.price) ||
          (table.kind === 'flavor' && response.price !== null)
        ) {
          this.saveError.set('Não foi possível confirmar a alteração recebida.');
          return;
        }
        this.dialog().nativeElement.close();
        this.toast.success(item ? 'Alterações salvas.' : 'Item criado com sucesso.');
        this.load(table, table.state().page);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.saveError.set(this.errorMessage(error, 'Não foi possível salvar os dados.'));
      },
    });
  }

  protected refreshAfterFailure(table: CatalogTable): void {
    this.closeForm();
    this.load(table, table.state().page);
  }

  protected toggleActive(table: CatalogTable, item: CatalogItem): void {
    if (table.state().loading || table.state().pendingId !== null) {
      return;
    }

    table.state.update((state) => ({ ...state, pendingId: item.id, actionError: '' }));
    this.api.put<unknown>(`${table.endpoint}/${item.id}`, { active: !item.active })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!isCatalogItem(response) || response.id !== item.id || response.active !== !item.active) {
            const message = 'Não foi possível confirmar a alteração.';
            table.state.update((state) => ({ ...state, pendingId: null, actionError: message }));
            this.toast.error(message);
            return;
          }
          table.state.update((state) => ({
            ...state, pendingId: null, items: state.items.map((row) => row.id === item.id ? response : row),
          }));
          this.toast.success(response.active ? 'Item ativado.' : 'Item desativado.');
        },
        error: (error: unknown) => {
          const message = this.errorMessage(error, 'Não foi possível alterar o status.');
          table.state.update((state) => ({ ...state, pendingId: null, actionError: message }));
          this.toast.error(message);
        },
      });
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
