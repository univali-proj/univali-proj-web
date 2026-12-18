import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { ApiService } from '../core/http/api.service';
import { ToastService } from '../shared/ui/toast/toast.service';

@Injectable({ providedIn: 'root' })
export class OrdersCountService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly requests = new Subject<void>();
  private readonly countState = signal<number | 'Erro' | null>(null);
  readonly count = this.countState.asReadonly();

  constructor() {
    this.requests.pipe(
      switchMap(() => this.api.get<unknown>('/admin/orders/count').pipe(
        catchError((error: unknown) => {
          if (!(error instanceof HttpErrorResponse && error.status === 401 && !this.auth.isAuthenticated())) {
            this.showError();
          }
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(),
    ).subscribe((response) => {
      if (
        typeof response === 'object' && response !== null && 'count' in response &&
        typeof response.count === 'number' && Number.isSafeInteger(response.count) && response.count >= 0
      ) {
        this.countState.set(response.count);
      } else {
        this.showError();
      }
    });
  }

  refresh(): void {
    this.countState.set(null);
    this.requests.next();
  }

  private showError(): void {
    this.countState.set('Erro');
    this.toast.error('Não foi possível carregar a quantidade de pedidos.');
  }
}
