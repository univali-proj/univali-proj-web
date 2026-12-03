import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService, ApiRequestOptions } from '../http/api.service';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  active?: boolean;
  role?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type?: string;
  user?: AuthUser;
}

const TOKEN_STORAGE_KEY = 'confitto_access_token';
const USER_STORAGE_KEY = 'confitto_auth_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);

  private readonly tokenState = signal<string | null>(this.readStoredToken());
  private readonly userState = signal<AuthUser | null>(this.readStoredUser());

  readonly token = this.tokenState.asReadonly();
  readonly user = this.userState.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenState()));
  readonly isAdmin = computed(() => this.userState()?.role === 'admin');

  getToken(): string | null {
    return this.tokenState();
  }

  login(credentials: LoginCredentials): Observable<TokenResponse> {
    return this.api.post<TokenResponse>('/auth/login', credentials).pipe(
      tap((response) => {
        this.saveSession(response.access_token, response.user ?? null);
      }),
    );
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
    storage?.removeItem(USER_STORAGE_KEY);
    this.tokenState.set(null);
    this.userState.set(null);
  }

  private saveSession(token: string, user: AuthUser | null): void {
    const storage = this.getStorage();
    storage?.setItem(TOKEN_STORAGE_KEY, token);
    this.tokenState.set(token);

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
