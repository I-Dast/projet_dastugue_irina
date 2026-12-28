import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngxs/store';
import { AuthState } from '../store/auth.state';

export const adminGuard: CanActivateFn = () => {
  const store = inject(Store);
  return store.selectSnapshot(AuthState.isAdmin) || inject(Router).parseUrl('/login');
};
