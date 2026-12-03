import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { buildApiUrl } from '../http/api-url';
import { SESSION_GUARD_REQUEST } from './auth-context';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBase = buildApiUrl('');
  const isApiRequest = req.url === apiBase || req.url.startsWith(`${apiBase}/`);

  if (!isApiRequest) {
    return next(req);
  }

  const loginUrl = buildApiUrl('/auth/login');
  const registerUrl = buildApiUrl('/auth/register');
  const isPublicAuthRequest = req.url === loginUrl || req.url === registerUrl;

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

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse && error.status === 401 && !isPublicAuthRequest &&
        token && auth.getToken() === token
      ) {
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
      }
      return throwError(() => error);
    }),
  );
};

