import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Store } from '@ngxs/store';
import { environment } from '../../environments/environment';
import { getStoredAccessToken } from '../services/auth-session';
import { AuthState } from '../store/auth.state';

const apiPrefixes = [
  `${environment.apiUrl.replace(/\/$/, '')}/api/`,
  ...(environment.useMock
    ? [`${environment.apiBaseUrl.replace(/\/$/, '')}/tp3/`]
    : []),
];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    request.headers.has('Authorization') ||
    !apiPrefixes.some((prefix) => request.url.startsWith(prefix))
  ) {
    return next(request);
  }

  const store = inject(Store);
  if (!store.selectSnapshot(AuthState.isAuthenticated)) {
    return next(request);
  }

  const accessToken =
    store.selectSnapshot(AuthState.accessToken) ?? getStoredAccessToken();
  if (!accessToken) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: { Authorization: `Bearer ${accessToken}` },
    }),
  );
};
