import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiService } from '../http/api.service';
import { buildApiUrl } from '../http/api-url';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('AuthService e authInterceptor', () => {
  let auth: AuthService;
  let api: ApiService;
  let http: HttpClient;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('deve salvar o token no login e enviá-lo no header Authorization: Bearer <token>', () => {
    let loginToken: string | undefined;

    auth.login({ email: 'davi@example.com', password: 'secret' }).subscribe((res) => {
      loginToken = res.access_token;
    });

    const loginReq = httpTesting.expectOne(buildApiUrl('/auth/login'));
    expect(loginReq.request.url).toBe('http://localhost:8000/api/v1/auth/login');
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({
      access_token: 'jwt-token-123',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    expect(loginToken).toBe('jwt-token-123');
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.getToken()).toBe('jwt-token-123');

    api.get('/auth/me').subscribe();
    const meReq = httpTesting.expectOne(buildApiUrl('/auth/me'));
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer jwt-token-123');
    meReq.flush({ id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' });
  });

  it('não deve enviar Authorization para URLs externas nem para /auth/register', () => {
    localStorage.setItem('confitto_access_token', 'jwt-token-123');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);

    auth.register({ name: 'Novo', email: 'novo@example.com', password: 'secret' }).subscribe();
    const registerReq = httpTesting.expectOne(buildApiUrl('/auth/register'));
    expect(registerReq.request.headers.has('Authorization')).toBe(false);
    registerReq.flush({ id: 2, name: 'Novo', email: 'novo@example.com', active: true, role: 'user' });

    http.get('https://example.com/public').subscribe();
    const externalReq = httpTesting.expectOne('https://example.com/public');
    expect(externalReq.request.headers.has('Authorization')).toBe(false);
    externalReq.flush({});
  });

  it('deve limpar a sessão quando um endpoint protegido retornar 401', () => {
    auth.login({ email: 'davi@example.com', password: 'secret' }).subscribe();
    httpTesting.expectOne(buildApiUrl('/auth/login')).flush({
      access_token: 'expired-token',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    let statusCode: number | undefined;
    api.get('/orders').subscribe({
      error: (err) => {
        statusCode = err.status;
      },
    });

    const ordersReq = httpTesting.expectOne(buildApiUrl('/orders'));
    expect(ordersReq.request.headers.get('Authorization')).toBe('Bearer expired-token');
    ordersReq.flush({ detail: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusCode).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.getToken()).toBeNull();
  });
});
