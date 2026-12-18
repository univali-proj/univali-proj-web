import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { environment } from '../../../env/environment.local';
import { ApiService } from '../http/api.service';

/**
 * Notificações por e-mail (issue #20) — lado web.
 *
 * A API ainda não tem o serviço de e-mail (issue #17 da API), então o envio
 * fica atrás de `environment.emailNotificationsEnabled` (padrão `false`):
 * desabilitado, nenhum request é feito. Quando a API expuser o endpoint
 * (padrão `/notifications/email`, relativo à base da API), basta habilitar
 * a flag no environment. Contrato completo em `docs/email-notifications.md`.
 *
 * Falhas são silenciosas por design: `notify` nunca emite erro, para a
 * notificação jamais quebrar o fluxo do pedido.
 */
export type EmailNotificationEvent = 'order_paid' | 'order_cancelled' | 'order_ready';

export interface EmailNotificationPayload {
  event: EmailNotificationEvent;
  to: string;
  subject: string;
  body: string;
  order_id: number;
}

export interface EmailNotificationRequest {
  /** E-mail do cliente; sem destinatário válido nada é enviado. */
  to: string | null | undefined;
  orderId: number;
  /** Código público do pedido (uuid), quando houver, para citar no texto. */
  orderCode?: string | null;
  customerName?: string | null;
}

@Injectable({ providedIn: 'root' })
export class EmailNotificationService {
  private readonly api = inject(ApiService);

  /**
   * Compõe assunto/corpo do evento e posta para a API, se habilitado.
   * Emite `true` somente se o POST foi aceito; `false` se desabilitado,
   * sem destinatário ou se o envio falhou (sem propagar o erro).
   */
  notify(event: EmailNotificationEvent, request: EmailNotificationRequest): Observable<boolean> {
    const to = request.to?.trim();
    if (!environment.emailNotificationsEnabled || !to) {
      return of(false);
    }
    const payload = this.compose(event, { ...request, to });
    return this.api.post<unknown>(environment.emailNotificationsEndpoint, payload).pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  private compose(
    event: EmailNotificationEvent,
    request: EmailNotificationRequest & { to: string },
  ): EmailNotificationPayload {
    const code = request.orderCode?.trim();
    const orderLabel = code ? `pedido ${code}` : `pedido #${request.orderId}`;
    const greeting = request.customerName?.trim() ? `Olá, ${request.customerName.trim()}!` : 'Olá!';

    const texts: Record<EmailNotificationEvent, { subject: string; body: string }> = {
      order_paid: {
        subject: `Pagamento confirmado — ${orderLabel} | Confitto`,
        body: [
          greeting,
          '',
          `Recebemos o pagamento do seu ${orderLabel} na Confitto.`,
          'Seu pedido já entrou na nossa fila de produção e avisaremos quando estiver pronto.',
          '',
          'Obrigado pela preferência!',
          'Equipe Confitto',
        ].join('\n'),
      },
      order_cancelled: {
        subject: `Pedido cancelado — ${orderLabel} | Confitto`,
        body: [
          greeting,
          '',
          `Seu ${orderLabel} na Confitto foi cancelado.`,
          'Se você não reconhece este cancelamento ou tem dúvidas sobre reembolso, responda a este e-mail ou fale com a gente.',
          '',
          'Equipe Confitto',
        ].join('\n'),
      },
      order_ready: {
        subject: `Seu pedido está pronto — ${orderLabel} | Confitto`,
        body: [
          greeting,
          '',
          `Seu ${orderLabel} na Confitto está pronto!`,
          'Você já pode retirar na loja ou aguardar a entrega, conforme combinado no pedido.',
          '',
          'Obrigado pela preferência!',
          'Equipe Confitto',
        ].join('\n'),
      },
    };

    return {
      event,
      to: request.to,
      subject: texts[event].subject,
      body: texts[event].body,
      order_id: request.orderId,
    };
  }
}
