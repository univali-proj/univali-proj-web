import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideIcons } from '@ng-icons/core';
import { authInterceptor } from '../core/auth/auth.interceptor';
import { buildApiUrl } from '../core/http/api-url';
import { ICONS } from '../shared/ui/icons';
import { Landing } from './landing';
import { LandingMobile } from './landing-mobile';

describe('Landing autenticação', () => {
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Landing, LandingMobile],
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideIcons(ICONS),
      ],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('deve validar campos obrigatórios antes de chamar a API', async () => {
    const fixture = TestBed.createComponent(Landing);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const form = el.querySelector('#login form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.querySelector('#login .field-error')?.textContent).toContain('Informe seu e-mail.');
    httpTesting.expectNone(buildApiUrl('/auth/login'));
  });

  it('deve autenticar, validar sessão com Bearer token e fazer logout', async () => {
    const fixture = TestBed.createComponent(Landing);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const emailInput = el.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = el.querySelector('#login-password') as HTMLInputElement;
    emailInput.value = 'davi@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = '123456';
    passwordInput.dispatchEvent(new Event('input'));

    const form = el.querySelector('#login form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const loginReq = httpTesting.expectOne(buildApiUrl('/auth/login'));
    expect(loginReq.request.body).toEqual({ email: 'davi@example.com', password: '123456' });
    loginReq.flush({
      access_token: 'abc.def.ghi',
      token_type: 'bearer',
      user: { id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' },
    });

    fixture.detectChanges();
    expect(el.querySelector('.login-status')?.textContent).toContain('Davi');

    const validateBtn = el.querySelector('.login-btn-solid') as HTMLButtonElement;
    validateBtn.click();

    const meReq = httpTesting.expectOne(buildApiUrl('/auth/me'));
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer abc.def.ghi');
    meReq.flush({ id: 1, name: 'Davi', email: 'davi@example.com', active: true, role: 'user' });

    fixture.detectChanges();
    expect(el.querySelector('.login-feedback')?.textContent).toContain(
      'Sessão válida para Davi (davi@example.com).',
    );

    const buttons = Array.from(el.querySelectorAll('#login button')) as HTMLButtonElement[];
    const logoutBtn = buttons.find((btn) => btn.textContent?.trim() === 'Sair');
    logoutBtn?.click();

    fixture.detectChanges();
    expect(el.querySelector('#login form')).not.toBeNull();
  });

  it('deve permitir alternar para registro e criar conta', async () => {
    const fixture = TestBed.createComponent(Landing);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const switchBtn = el.querySelector('#login .auth-switch') as HTMLButtonElement;
    switchBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('#login-title')?.textContent?.trim()).toBe('Registre-se');

    const nameInput = el.querySelector('#login-name') as HTMLInputElement;
    const emailInput = el.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = el.querySelector('#login-password') as HTMLInputElement;
    nameInput.value = 'Maria';
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = 'maria@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'segredo123';
    passwordInput.dispatchEvent(new Event('input'));

    const form = el.querySelector('#login form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const registerReq = httpTesting.expectOne(buildApiUrl('/auth/register'));
    expect(registerReq.request.body).toEqual({
      name: 'Maria',
      email: 'maria@example.com',
      password: 'segredo123',
    });
    registerReq.flush({
      id: 2,
      name: 'Maria',
      email: 'maria@example.com',
      active: true,
      role: 'user',
    });

    fixture.detectChanges();
    expect(el.querySelector('#login-title')?.textContent?.trim()).toBe('Login');
    expect(el.querySelector('.login-feedback')?.textContent).toContain('Conta criada com sucesso!');
  });

  it('deve renderizar a seção #login no LandingMobile e autenticar', async () => {
    const fixture = TestBed.createComponent(LandingMobile);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const emailInput = el.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = el.querySelector('#login-password') as HTMLInputElement;
    expect(emailInput).not.toBeNull();
    expect(passwordInput).not.toBeNull();

    emailInput.value = 'ana@example.com';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = '123456';
    passwordInput.dispatchEvent(new Event('input'));

    const form = el.querySelector('#login form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const loginReq = httpTesting.expectOne(buildApiUrl('/auth/login'));
    loginReq.flush({
      access_token: 'mobile-jwt',
      token_type: 'bearer',
      user: { id: 3, name: 'Ana', email: 'ana@example.com', active: true, role: 'user' },
    });

    fixture.detectChanges();
    expect(el.querySelector('.login-status')?.textContent).toContain('Ana');
  });
});
