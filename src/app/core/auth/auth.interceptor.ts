import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { buildApiUrl } from '../http/api-url';
import { AUTH_RETRY_REQUEST, REFRESH_REQUEST, SESSION_GUARD_REQUEST } from './auth-context';
import { AuthService } from './auth.service';

/**
 * Anexa o Bearer nas requisições à API e trata sessão expirada (issue #19):
 * em 401 ou 403 de requisição autenticada (fora login/register/refresh e
 * sem retry prévio), tenta renovar via refresh_token uma única vez e repete
 * a requisição original com o novo token. Se não houver refresh_token ou o
 * refresh falhar, mantém o comportamento de sessão expirada (logout + toast
 * + redirect para /login), estendido ao 403 quando havia token.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBase = buildApiUrl('');
  const isApiRequest = req.url === apiBase || req.url.startsWith(`${apiBase}/`);

  if (!isApiRequest) {
    return next(req);
  }

  const publicAuthUrls = [
    buildApiUrl('/auth/login'),
    buildApiUrl('/auth/register'),
    buildApiUrl('/auth/refresh'),
  ];
  const isPublicAuthRequest = publicAuthUrls.includes(req.url);

  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  const token = auth.getToken();

  const outgoingReq =
    token && !isPublicAuthRequest && !req.headers.has('Authorization')
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      : req;

  const expireSession = (): void => {
    const navigation = router.currentNavigation();
    const destination = navigation?.finalUrl ?? navigation?.extractedUrl;
    const returnUrl = destination ? router.serializeUrl(destination) : router.url;
    auth.logout();
    toast.error('Sua sessão expirou. Faça login novamente.');
    if (
      !req.context.get(SESSION_GUARD_REQUEST) && returnUrl !== '/login' &&
      !returnUrl.startsWith('/login?') && !returnUrl.startsWith('/login#')
    ) {
      void router.navigate(['/login'], { queryParams: { returnUrl } });
    }
  };

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      const isAuthError =
        error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403);
      const canRefresh =
        isAuthError &&
        !isPublicAuthRequest &&
        !req.context.get(REFRESH_REQUEST) &&
        !req.context.get(AUTH_RETRY_REQUEST) &&
        Boolean(token) &&
        auth.getToken() === token;

      if (!canRefresh) {
        return throwError(() => error);
      }

      if (!auth.getRefreshToken()) {
        expireSession();
        return throwError(() => error);
      }

      let refreshed = false;
      return auth.refreshSession().pipe(
        switchMap((response) => {
          refreshed = true;
          const retryReq = req.clone({
            setHeaders: {
              Authorization: `Bearer ${response.access_token}`,
            },
            context: req.context.set(AUTH_RETRY_REQUEST, true),
          });
          return next(retryReq).pipe(
            catchError((retryError: unknown) => {
              // Refresh funcionou, mas a API ainda rejeita o token novo:
              // sessão inválida. Um 403 aqui é falta de permissão, não
              // sessão expirada, então não desloga.
              if (
                retryError instanceof HttpErrorResponse && retryError.status === 401 &&
                auth.getToken() === response.access_token
              ) {
                expireSession();
              }
              return throwError(() => retryError);
            }),
          );
        }),
        catchError((refreshError: unknown) => {
          // Erros do retry já tratados acima também passam por aqui;
          // só expira a sessão quando quem falhou foi o próprio refresh.
          if (!refreshed) {
            if (auth.getToken() === token) {
              expireSession();
            }
            return throwError(() => error);
          }
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
