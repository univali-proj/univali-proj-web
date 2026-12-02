import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { buildApiUrl } from '../http/api-url';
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
      if (error instanceof HttpErrorResponse && error.status === 401 && !isPublicAuthRequest) {
        auth.logout();
      }
      return throwError(() => error);
    }),
  );
};

