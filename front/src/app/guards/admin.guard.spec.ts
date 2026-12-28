import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { provideStore } from '@ngxs/store';
import { UserService } from '../services/user.service';
import { AuthState } from '../store/auth.state';
import { adminGuard } from './admin.guard';

describe('adminGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([]), provideStore([AuthState])],
    });
  });

  it('redirects an authenticated regular user away from admin routes', () => {
    TestBed.inject(UserService).startSession(
      {
        id: 1,
        login: 'regular-user',
        nom: 'Test',
        prenom: 'Utilisateur',
        email: 'user@example.com',
        telephone: '',
        isAdmin: false,
      },
      'user-token',
    );

    const result = TestBed.runInInjectionContext(() =>
      adminGuard(
        {} as ActivatedRouteSnapshot,
        { url: '/admin/users' } as RouterStateSnapshot,
      ),
    );
    expect(result).toEqual(TestBed.inject(Router).parseUrl('/login'));
  });

  it('allows an authenticated administrator', () => {
    TestBed.inject(UserService).startSession(
      {
        id: 2,
        login: 'admin',
        nom: 'Admin',
        prenom: 'Compte',
        email: 'admin@example.com',
        telephone: '',
        isAdmin: true,
      },
      'admin-token',
    );

    const result = TestBed.runInInjectionContext(() =>
      adminGuard(
        {} as ActivatedRouteSnapshot,
        { url: '/admin/users' } as RouterStateSnapshot,
      ),
    );
    expect(result).toBe(true);
  });
});
