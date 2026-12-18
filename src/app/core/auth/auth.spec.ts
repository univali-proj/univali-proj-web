import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
        // Rota curinga para o redirect de sessão expirada não gerar erro NG04002
        provideRouter([{ path: '**', children: [] }]),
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
        // Rota curinga para o redirect de sessão expirada não gerar erro NG04002
        provideRouter([{ path: '**', children: [] }]),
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

  it('deve persistir o refresh_token do login "lembre da minha sessão" e limpar no logout', () => {
    auth
      .login({ email: 'davi@example.com', password: 'secret', remember_me: true })
      .subscribe();
    const loginReq = httpTesting.expectOne(buildApiUrl('/auth/login'));
    expect(loginReq.request.body).toEqual({
      email: 'davi@example.com',
      password: 'secret',
      remember_me: true,
    });
    loginReq.flush({
      access_token: 'jwt-token-123',
      refresh_token: 'refresh-123',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    expect(auth.getRefreshToken()).toBe('refresh-123');
    expect(localStorage.getItem('confitto_refresh_token')).toBe('refresh-123');

    auth.logout();
    expect(auth.getRefreshToken()).toBeNull();
    expect(localStorage.getItem('confitto_refresh_token')).toBeNull();
  });

  it('em 403 com refresh_token, renova a sessão e repete a requisição original', () => {
    auth
      .login({ email: 'davi@example.com', password: 'secret', remember_me: true })
      .subscribe();
    httpTesting.expectOne(buildApiUrl('/auth/login')).flush({
      access_token: 'jwt-expirado',
      refresh_token: 'refresh-123',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    let orders: unknown;
    api.get('/orders').subscribe((response) => {
      orders = response;
    });

    const firstReq = httpTesting.expectOne(buildApiUrl('/orders'));
    expect(firstReq.request.headers.get('Authorization')).toBe('Bearer jwt-expirado');
    firstReq.flush({ detail: 'Token expirado' }, { status: 403, statusText: 'Forbidden' });

    const refreshReq = httpTesting.expectOne(buildApiUrl('/auth/refresh'));
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.body).toEqual({ refresh_token: 'refresh-123' });
    expect(refreshReq.request.headers.has('Authorization')).toBe(false);
    refreshReq.flush({
      access_token: 'jwt-novo',
      refresh_token: 'refresh-456',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    const retryReq = httpTesting.expectOne(buildApiUrl('/orders'));
    expect(retryReq.request.headers.get('Authorization')).toBe('Bearer jwt-novo');
    retryReq.flush([{ id: 1 }]);

    expect(orders).toEqual([{ id: 1 }]);
    expect(auth.getToken()).toBe('jwt-novo');
    expect(auth.getRefreshToken()).toBe('refresh-456');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('se o refresh falhar, limpa a sessão (logout) e propaga o erro original', () => {
    auth
      .login({ email: 'davi@example.com', password: 'secret', remember_me: true })
      .subscribe();
    httpTesting.expectOne(buildApiUrl('/auth/login')).flush({
      access_token: 'jwt-expirado',
      refresh_token: 'refresh-invalido',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    let statusCode: number | undefined;
    api.get('/orders').subscribe({
      error: (err) => {
        statusCode = err.status;
      },
    });

    httpTesting
      .expectOne(buildApiUrl('/orders'))
      .flush({ detail: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });
    httpTesting
      .expectOne(buildApiUrl('/auth/refresh'))
      .flush({ detail: 'Refresh inválido' }, { status: 401, statusText: 'Unauthorized' });

    expect(statusCode).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.getToken()).toBeNull();
    expect(auth.getRefreshToken()).toBeNull();
    expect(localStorage.getItem('confitto_refresh_token')).toBeNull();
  });

  it('em 403 sem refresh_token, encerra a sessão como expirada', () => {
    auth.login({ email: 'davi@example.com', password: 'secret' }).subscribe();
    httpTesting.expectOne(buildApiUrl('/auth/login')).flush({
      access_token: 'jwt-token-123',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });
    expect(auth.getRefreshToken()).toBeNull();

    let statusCode: number | undefined;
    api.get('/orders').subscribe({
      error: (err) => {
        statusCode = err.status;
      },
    });
    httpTesting
      .expectOne(buildApiUrl('/orders'))
      .flush({ detail: 'Token expirado' }, { status: 403, statusText: 'Forbidden' });

    expect(statusCode).toBe(403);
    expect(auth.isAuthenticated()).toBe(false);
    httpTesting.expectNone(buildApiUrl('/auth/refresh'));
  });
});
