import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiService } from '../core/http/api.service';
import { isRecord } from './paginated-resource';

class PaymentError extends Error {}

export function requestError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && isRecord(error.error) &&
      typeof error.error['detail'] === 'string' && error.error['detail'].trim()) {
    return error.error['detail'];
  }
  return error instanceof PaymentError ? error.message : fallback;
}

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);

  start(orderId: number): Observable<void> {
    return this.api.post<unknown>('/checkout-session', { checkout_order_id: orderId }).pipe(
      map((response) => {
        if (!isRecord(response) || typeof response['url'] !== 'string') {
          throw new PaymentError('Não foi possível interpretar o endereço de pagamento.');
        }
        let url: URL;
        try {
          url = new URL(response['url']);
        } catch (error) {
          if (error instanceof TypeError) {
            throw new PaymentError('O endereço de pagamento recebido é inválido.');
          }
          throw error;
        }
        if (url.protocol !== 'https:' || url.username || url.password) {
          throw new PaymentError('O endereço de pagamento recebido é inválido.');
        }
        const window = this.document.defaultView;
        if (!window) {
          throw new PaymentError('Não foi possível abrir o pagamento.');
        }
        window.location.assign(url.href);
      }),
    );
  }
}
