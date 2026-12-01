import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { environment } from '../../env/environment.local';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-landing',
  imports: [NgIcon],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  protected readonly document = inject(DOCUMENT);
  protected readonly auth = inject(AuthService);
  private readonly header = viewChild<ElementRef<HTMLElement>>('header');
  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly contactField = viewChild<ElementRef<HTMLTextAreaElement>>('contactField');
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('nameField');
  private readonly emailField = viewChild<ElementRef<HTMLInputElement>>('emailField');
  private readonly passwordField = viewChild<ElementRef<HTMLInputElement>>('passwordField');
  private lastScrollPosition = 0;
  private scrollDirection = 0;
  private scrollDistance = 0;

  protected readonly menuOpen = signal(false);
  protected readonly headerHidden = signal(false);
  protected readonly contactMessage = signal('');
  protected readonly contactError = signal(false);
  protected readonly authMode = signal<'login' | 'register'>('login');
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly authError = signal('');
  protected readonly authSuccess = signal('');
  protected readonly authSubmitting = signal(false);
  protected readonly navigation = [
    { id: 'inicio', label: 'Início' },
    { id: 'bolos', label: 'Nossos bolos' },
    { id: 'sobre', label: 'Sobre a Confitto' },
    { id: 'encomendas', label: 'Como encomendar' },
    { id: 'contato', label: 'Contato' },
    { id: 'login', label: 'Login' }
    { id: 'login', label: 'Login' }
  ];
  protected readonly previews = [
    { title: 'Escolha o sabor do bolo', image: 'hero2.jpg', description: 'Tradicionais ou especiais; ninho, prestígio, nutella e muito mais.' },
    { title: 'Deixe seu bolo mais lindo', image: 'hero3.jpg', description: 'Adicione flores, letras, papel de arroz e outras decorações.' },
    { title: 'Docinhos para completar', image: 'hero4.jpg', description: 'Brigadeiros, beijinho, leite ninho e outros acompanhamentos.' },
  ];
  protected readonly steps = [
    { title: 'Entregas', description: 'Temos opção de entrega ou retirada em nosso endereço em Camboriú, bairro Santa Regina. Em pedidos para domingo, a entrega será feita no sábado.' },
    { title: 'Pagamentos', description: 'Aceitamos PIX, cartão de crédito ou débito via link. O pedido só será efetuado com o pagamento integral do valor no dia da reserva da data.' },
    { title: 'Cancelamentos', description: 'O valor é devolvido 100% para pedidos cancelados até 7 dias antes da entrega e 50% para pedidos até 4 dias antes da entrega.' },
  ];

  @HostListener('window:scroll')
  protected onScroll(): void {
    const position = Math.max(0, this.document.defaultView?.scrollY ?? 0);
    const delta = position - this.lastScrollPosition;
    this.lastScrollPosition = position;

    if (position <= 80 || this.menuOpen() || this.hasHeaderFocus()) {
      this.headerHidden.set(false);
      this.scrollDistance = 0;
      return;
    }

    const direction = Math.sign(delta);
    if (direction !== this.scrollDirection) {
      this.scrollDistance = 0;
      this.scrollDirection = direction;
    }
    this.scrollDistance += Math.abs(delta);
    if (this.scrollDistance >= 8) {
      this.headerHidden.set(direction > 0);
    }
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
    this.headerHidden.set(false);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected revealHeader(): void {
    this.headerHidden.set(false);
  }

  @HostListener('document:keydown.escape')
  protected dismissMenu(): void {
    if (this.menuOpen()) {
      this.closeMenu();
      this.menuButton()?.nativeElement.focus();
    }
  }

  protected openProducts(): void { }

  protected updateContactMessage(message: string): void {
    this.contactMessage.set(message);
    if (message.trim()) {
      this.contactError.set(false);
    }
  }

  protected openContact(): void {
    const message = this.contactMessage().trim();
    if (!message) {
      this.contactError.set(true);
      this.contactField()?.nativeElement.focus();
      return;
    }

    // O wa.me exige apenas dígitos no número, em formato internacional
    const number = environment.contactNumber.replace(/\D/g, '');
    const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    this.document.defaultView?.open(url, '_blank', 'noopener,noreferrer');
  }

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
            this.auth.fetchCurrentUser().subscribe({ error: () => { } });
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

  private hasHeaderFocus(): boolean {
    return this.header()?.nativeElement.contains(this.document.activeElement) ?? false;
  }
}
