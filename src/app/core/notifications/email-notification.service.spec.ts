import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../env/environment.local';
import { buildApiUrl } from '../http/api-url';
import { EmailNotificationService } from './email-notification.service';

describe('EmailNotificationService', () => {
  let service: EmailNotificationService;
  let httpTesting: HttpTestingController;
  const originalEnabled = environment.emailNotificationsEnabled;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EmailNotificationService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.emailNotificationsEnabled = originalEnabled;
    httpTesting.verify();
  });

  it('desabilitado (padrão até a API #17 existir) não chama a API', () => {
    environment.emailNotificationsEnabled = false;
    let result: boolean | undefined;
    service
      .notify('order_paid', { to: 'cliente@example.com', orderId: 42, orderCode: 'ABC123' })
      .subscribe((value) => (result = value));

    expect(result).toBe(false);
    httpTesting.expectNone(buildApiUrl(environment.emailNotificationsEndpoint));
  });

  it('habilitado compõe assunto/corpo e posta o payload do contrato', () => {
    environment.emailNotificationsEnabled = true;
    let result: boolean | undefined;
    service
      .notify('order_ready', {
        to: 'cliente@example.com',
        orderId: 42,
        orderCode: 'ABC123',
        customerName: 'Maria',
      })
      .subscribe((value) => (result = value));

    const req = httpTesting.expectOne(buildApiUrl(environment.emailNotificationsEndpoint));
    expect(req.request.method).toBe('POST');
    expect(req.request.body.event).toBe('order_ready');
    expect(req.request.body.to).toBe('cliente@example.com');
    expect(req.request.body.order_id).toBe(42);
    expect(req.request.body.subject).toContain('ABC123');
    expect(req.request.body.body).toContain('Olá, Maria!');
    expect(req.request.body.body).toContain('está pronto');
    req.flush({ ok: true });

    expect(result).toBe(true);
  });

  it('falha no envio é silenciosa (emite false, nunca erro)', () => {
    environment.emailNotificationsEnabled = true;
    let result: boolean | undefined;
    let failed = false;
    service.notify('order_cancelled', { to: 'cliente@example.com', orderId: 7 }).subscribe({
      next: (value) => (result = value),
      error: () => (failed = true),
    });

    httpTesting
      .expectOne(buildApiUrl(environment.emailNotificationsEndpoint))
      .flush({ detail: 'SMTP indisponível' }, { status: 503, statusText: 'Service Unavailable' });

    expect(failed).toBe(false);
    expect(result).toBe(false);
  });

  it('sem destinatário não chama a API mesmo habilitado', () => {
    environment.emailNotificationsEnabled = true;
    let result: boolean | undefined;
    service.notify('order_paid', { to: null, orderId: 1 }).subscribe((value) => (result = value));

    expect(result).toBe(false);
    httpTesting.expectNone(buildApiUrl(environment.emailNotificationsEndpoint));
  });
});
