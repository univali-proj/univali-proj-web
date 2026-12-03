import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('nameField');
  private readonly emailField = viewChild<ElementRef<HTMLInputElement>>('emailField');
  private readonly passwordField = viewChild<ElementRef<HTMLInputElement>>('passwordField');

  protected readonly authMode = signal<'login' | 'register'>('login');
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly authError = signal('');
  protected readonly authSuccess = signal('');
  protected readonly authSubmitting = signal(false);

  protected updateName(value: string): void {
    this.name.set(value);
    if (value.trim()) {
      this.authError.set('');
    }
  }

  protected updateEmail(value: string): void {
    this.email.set(value);
    if (value.trim()) {
      this.authError.set('');
    }
  }

  protected updatePassword(value: string): void {
    this.password.set(value);
    if (value) {
      this.authError.set('');
    }
  }

  protected toggleAuthMode(): void {
    if (this.authSubmitting()) {
      return;
    }

    this.authMode.update((mode) => (mode === 'login' ? 'register' : 'login'));
    this.password.set('');
    this.authError.set('');
    this.authSuccess.set('');
  }

  protected submitAuth(): void {
    if (this.authSubmitting()) {
      return;
    }

    const name = this.name().trim();
    const email = this.email().trim().toLowerCase();
    const password = this.password();
    this.authError.set('');
    this.authSuccess.set('');

    if (this.authMode() === 'register' && !name) {
      this.authError.set('Informe seu nome.');
      this.nameField()?.nativeElement.focus();
      return;
    }

    if (!email) {
      this.authError.set('Informe seu e-mail.');
      this.emailField()?.nativeElement.focus();
      return;
    }

    if (!this.isValidEmail(email)) {
      this.authError.set('Informe um e-mail válido.');
      this.emailField()?.nativeElement.focus();
      return;
    }

    if (!password) {
      this.authError.set('Informe sua senha.');
      this.passwordField()?.nativeElement.focus();
      return;
    }

    if (this.authMode() === 'register' && password.length < 6) {
      this.authError.set('A senha deve ter pelo menos 6 caracteres.');
      this.passwordField()?.nativeElement.focus();
      return;
    }

    this.authSubmitting.set(true);

    if (this.authMode() === 'login') {
      this.auth.login({ email, password }).subscribe({
        next: (response) => {
          this.authSubmitting.set(false);
          this.password.set('');
          this.authSuccess.set('Login realizado com sucesso.');
          if (!response.user) {
            this.auth.fetchCurrentUser().subscribe({
              next: () => this.returnAfterLogin(),
              error: (error: unknown) => {
                this.authError.set(this.extractAuthError(error, 'Não foi possível carregar os dados da sua conta.'));
              },
            });
          } else {
            this.returnAfterLogin();
          }
        },
        error: (error: unknown) => {
          this.authSubmitting.set(false);
          this.authError.set(this.extractAuthError(error, 'Não foi possível fazer login.'));
        },
      });
      return;
    }

    this.auth.register({ name, email, password }).subscribe({
      next: () => {
        this.authSubmitting.set(false);
        this.password.set('');
        this.authMode.set('login');
        this.authSuccess.set('Conta criada com sucesso! Faça login para continuar.');
      },
      error: (error: unknown) => {
        this.authSubmitting.set(false);
        this.authError.set(this.extractAuthError(error, 'Não foi possível concluir o cadastro.'));
      },
    });
  }

  protected verifySession(): void {
    if (this.authSubmitting()) {
      return;
    }

    this.authError.set('');
    this.authSuccess.set('');
    this.authSubmitting.set(true);

    this.auth.fetchCurrentUser().subscribe({
      next: (user) => {
        this.authSubmitting.set(false);
        this.authSuccess.set(`Sessão válida para ${user.name} (${user.email}).`);
      },
      error: (error: unknown) => {
        this.authSubmitting.set(false);
        this.authError.set(this.extractAuthError(error, 'Sessão inválida ou expirada.'));
      },
    });
  }

  private isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  private returnAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (
      returnUrl?.startsWith('/') && !returnUrl.startsWith('//') && !returnUrl.includes('\\') &&
      returnUrl !== '/login' && !returnUrl.startsWith('/login?') && !returnUrl.startsWith('/login#')
    ) {
      void this.router.navigateByUrl(returnUrl);
    }
  }

  protected logout(): void {
    this.auth.logout();
    this.password.set('');
    this.authError.set('');
    this.authSuccess.set('');
  }

  private extractAuthError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }

    if (error.status === 0) {
      return 'Não foi possível conectar ao servidor da API.';
    }

    const body = error.error;
    if (body && typeof body === 'object') {
      const detail = (body as { detail?: unknown; message?: unknown }).detail;
      if (typeof detail === 'string' && detail.trim()) {
        return detail;
      }
      if (Array.isArray(detail) && detail.length > 0) {
        const firstMsg = (detail[0] as { msg?: unknown })?.msg;
        if (typeof firstMsg === 'string' && firstMsg.trim()) {
          return firstMsg;
        }
      }
      const message = (body as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim()) {
        return message;
      }
    }

    return fallback;
  }
}
