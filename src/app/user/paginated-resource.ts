import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { parse } from 'lossless-json';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { ApiService } from '../core/http/api.service';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function parseJson(text: string): unknown {
  try {
    return parse(text, null, {
      parseNumber: (value) => {
        const number = Number(value);
        return /^-?\d+$/.test(value) && !Number.isSafeInteger(number) ? BigInt(value) : number;
      },
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

export function createPaginatedResource<T>(
  endpoint: string,
  isItem: (value: unknown) => value is T,
  errorMessage: string,
) {
  const api = inject(ApiService);
  const destroyRef = inject(DestroyRef);
  const requests = new Subject<number>();
  const items = signal<T[]>([]);
  const total = signal(0);
  const page = signal(1);
  const pageSize = signal(20);
  const loading = signal(false);
  const error = signal('');
  const totalPages = computed(() => Math.max(1, Math.min(1000000, Math.ceil(total() / pageSize()))));
  let requestedPage = 1;

  function load(nextPage: number): void {
    requestedPage = nextPage;
    loading.set(true);
    error.set('');
    requests.next(nextPage);
  }

  requests.pipe(
    switchMap((nextPage) => api.getText(endpoint, {
      params: { page: nextPage, page_size: pageSize() },
    }).pipe(
      catchError((failure: unknown) => {
        loading.set(false);
        const rawBody: unknown = failure instanceof HttpErrorResponse ? failure.error : null;
        const body = typeof rawBody === 'string' ? parseJson(rawBody) : rawBody;
        error.set(isRecord(body) && typeof body['detail'] === 'string' && body['detail'].trim()
          ? body['detail'] : errorMessage);
        return EMPTY;
      }),
    )),
    takeUntilDestroyed(destroyRef),
  ).subscribe((text) => {
    loading.set(false);
    const response = parseJson(text);
    if (
      !isRecord(response) || !Array.isArray(response['items']) || !response['items'].every(isItem) ||
      typeof response['total'] !== 'number' || !Number.isSafeInteger(response['total']) || response['total'] < 0 ||
      !isPositiveInteger(response['page']) || response['page'] > 1000000 || response['page'] !== requestedPage ||
      !isPositiveInteger(response['page_size']) || response['page_size'] > 100
    ) {
      error.set('Não foi possível interpretar os dados recebidos.');
      return;
    }
    const lastPage = Math.max(1, Math.min(1000000, Math.ceil(response['total'] / response['page_size'])));
    if (response['page'] > lastPage) {
      load(lastPage);
      return;
    }
    items.set(response['items']);
    total.set(response['total']);
    page.set(response['page']);
    pageSize.set(response['page_size']);
  });

  load(1);
  return { items, total, page, totalPages, loading, error, load, retry: () => load(requestedPage) };
}
