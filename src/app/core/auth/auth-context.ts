import { HttpContextToken } from '@angular/common/http';

export const SESSION_GUARD_REQUEST = new HttpContextToken(() => false);

/** Marca a chamada POST /auth/refresh para o interceptor não tentar refresh nela. */
export const REFRESH_REQUEST = new HttpContextToken(() => false);

/** Marca a requisição original repetida após um refresh (sem novo retry). */
export const AUTH_RETRY_REQUEST = new HttpContextToken(() => false);
