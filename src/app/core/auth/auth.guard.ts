import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { SESSION_GUARD_REQUEST } from './auth-context';
import { AuthService } from './auth.service';

export const authGuard: CanActivateChildFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);
  const loginUrl = router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

  if (!auth.isAuthenticated()) {
    return loginUrl;
  }

  const context = new HttpContext().set(SESSION_GUARD_REQUEST, true);
  return auth.fetchCurrentUser({ context }).pipe(
    // O token pode ter mudado por um refresh bem-sucedido no interceptor
    // (issue #19); sessão autenticada após validar é suficiente.
    map(() => (auth.isAuthenticated() ? true : loginUrl)),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403) && !auth.isAuthenticated()) {
        return of(loginUrl);
      }
      toast.error('Não foi possível validar sua sessão. Tente novamente.');
      return of(false);
    }),
  );
};
