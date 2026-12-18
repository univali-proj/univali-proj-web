import { DOCUMENT } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize, Observable, shareReplay, tap, throwError } from 'rxjs';
import { ApiService, ApiRequestOptions } from '../http/api.service';
import { REFRESH_REQUEST } from './auth-context';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  active?: boolean;
  role?: string;
  phone?: string | null;
}

export interface LoginCredentials {
  email: string;
  password: string;
  /** "Lembre da minha sessão": a API só devolve refresh_token se isto for true (issue #19/#16). */
  remember_me?: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  /** Telefone de contato opcional, normalizado (dígitos com DDI 55) — issue #18. */
  phone?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type?: string;
  user?: AuthUser;
  /** Presente só quando a API emite refresh (remember_me / rotação no /auth/refresh). */
  refresh_token?: string;
}

const TOKEN_STORAGE_KEY = 'confitto_access_token';
const REFRESH_TOKEN_STORAGE_KEY = 'confitto_refresh_token';
const USER_STORAGE_KEY = 'confitto_auth_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);

  private readonly tokenState = signal<string | null>(this.readStoredToken());
  private readonly refreshTokenState = signal<string | null>(this.readStoredRefreshToken());
  private readonly userState = signal<AuthUser | null>(this.readStoredUser());
  private refreshInFlight: Observable<TokenResponse> | null = null;

  readonly token = this.tokenState.asReadonly();
  readonly user = this.userState.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenState()));
  readonly isAdmin = computed(() => this.userState()?.role === 'admin');

  getToken(): string | null {
    return this.tokenState();
  }

  getRefreshToken(): string | null {
    return this.refreshTokenState();
  }

  login(credentials: LoginCredentials): Observable<TokenResponse> {
    return this.api.post<TokenResponse>('/auth/login', credentials).pipe(
      tap((response) => {
        // Só persiste refresh_token se a API devolver um; sem ele, limpa
        // qualquer refresh antigo para não reusar sessão de outro login.
        this.saveSession(response.access_token, response.user ?? null, response.refresh_token ?? null);
      }),
    );
  }

  /**
   * Renova a sessão via POST /auth/refresh { refresh_token } (issue #19;
   * endpoint da API é a issue #16). Single-flight: chamadas concorrentes
   * compartilham o mesmo request. A requisição é marcada com
   * REFRESH_REQUEST para o interceptor não recursar.
   */
  refreshSession(): Observable<TokenResponse> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('Sem refresh_token para renovar a sessão.'));
    }
    const context = new HttpContext().set(REFRESH_REQUEST, true);
    const request$ = this.api
      .post<TokenResponse>('/auth/refresh', { refresh_token: refreshToken }, { context })
      .pipe(
        tap((response) => {
          // Se a API rotacionar o refresh_token, guarda o novo; se não
          // devolver, mantém o atual.
          this.saveSession(
            response.access_token,
            response.user ?? this.userState(),
            response.refresh_token,
          );
        }),
        finalize(() => {
          if (this.refreshInFlight === request$) {
            this.refreshInFlight = null;
          }
        }),
        shareReplay(1),
      );
    this.refreshInFlight = request$;
    return request$;
  }

  register(payload: RegisterPayload): Observable<AuthUser> {
    return this.api.post<AuthUser>('/auth/register', payload);
  }

  fetchCurrentUser(options?: ApiRequestOptions): Observable<AuthUser> {
    const token = this.getToken();
    return this.api.get<AuthUser>('/auth/me', options).pipe(
      tap((user) => {
        if (this.getToken() === token) {
          this.saveUser(user);
        }
      }),
    );
  }

  logout(): void {
    const storage = this.getStorage();
    storage?.removeItem(TOKEN_STORAGE_KEY);
    storage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    storage?.removeItem(USER_STORAGE_KEY);
    this.tokenState.set(null);
    this.refreshTokenState.set(null);
    this.userState.set(null);
  }

  /**
   * @param refreshToken string = persiste; null = limpa; undefined = mantém o atual.
   */
  private saveSession(
    token: string,
    user: AuthUser | null,
    refreshToken?: string | null,
  ): void {
    const storage = this.getStorage();
    storage?.setItem(TOKEN_STORAGE_KEY, token);
    this.tokenState.set(token);

    if (refreshToken !== undefined) {
      if (refreshToken) {
        storage?.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
        this.refreshTokenState.set(refreshToken);
      } else {
        storage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
        this.refreshTokenState.set(null);
      }
    }

    if (user) {
      this.saveUser(user);
    } else {
      storage?.removeItem(USER_STORAGE_KEY);
      this.userState.set(null);
    }
  }

  private saveUser(user: AuthUser): void {
    this.getStorage()?.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this.userState.set(user);
  }

  private readStoredToken(): string | null {
    return this.getStorage()?.getItem(TOKEN_STORAGE_KEY) ?? null;
  }

  private readStoredRefreshToken(): string | null {
    return this.getStorage()?.getItem(REFRESH_TOKEN_STORAGE_KEY) ?? null;
  }

  private readStoredUser(): AuthUser | null {
    const raw = this.getStorage()?.getItem(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<AuthUser> | null;
      if (
        parsed &&
        typeof parsed.id === 'number' &&
        typeof parsed.name === 'string' &&
        typeof parsed.email === 'string'
      ) {
        return parsed as AuthUser;
      }
      this.getStorage()?.removeItem(USER_STORAGE_KEY);
      return null;
    } catch {
      this.getStorage()?.removeItem(USER_STORAGE_KEY);
      return null;
    }
  }

  private getStorage(): Storage | null {
    try {
      return this.document.defaultView?.localStorage ?? null;
    } catch {
      return null;
    }
  }
}
