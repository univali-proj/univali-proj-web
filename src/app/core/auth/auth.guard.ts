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

  const token = auth.getToken();
  const context = new HttpContext().set(SESSION_GUARD_REQUEST, true);
  return auth.fetchCurrentUser({ context }).pipe(
    map(() => {
      if (auth.getToken() === token) {
        return true;
      }
      if (!auth.isAuthenticated()) {
        return loginUrl;
      }
      toast.error('Não foi possível validar sua sessão. Tente novamente.');
      return false;
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !auth.isAuthenticated()) {
        return of(loginUrl);
      }
      toast.error('Não foi possível validar sua sessão. Tente novamente.');
      return of(false);
    }),
  );
};
