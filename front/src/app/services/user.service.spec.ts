import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideStore, Store } from '@ngxs/store';
import { environment } from '../../environments/environment';
import { AuthState } from '../store/auth.state';
import { USER_TOKEN_KEY } from './auth-session';
import { UserCredentials, UserProfile, UserService } from './user.service';

describe('UserService', () => {
  let service: UserService;
  let httpTesting: HttpTestingController;
  const apiEndpoint = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  const userProfile: UserProfile = {
    id: 1,
    login: 'ada.lovelace',
    nom: 'Lovelace',
    prenom: 'Ada',
    email: 'ada@example.com',
    telephone: '+33123456789',
    isAdmin: false,
  };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideStore([AuthState]),
      ],
    });
    service = TestBed.inject(UserService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates a user without sending password confirmation', () => {
    const requestBody = {
      login: userProfile.login,
      nom: userProfile.nom,
      prenom: userProfile.prenom,
      email: userProfile.email,
      telephone: userProfile.telephone,
      password: 'password123',
    };

    service.signup(requestBody).subscribe((user) => {
      expect(user).toEqual(userProfile);
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/users`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(requestBody);
    request.flush(userProfile);
  });

  it('lists users using the protected users endpoint', () => {
    service.startSession({
      ...userProfile,
      isAdmin: true,
    }, 'signed-admin-token');
    service.list().subscribe((users) => {
      expect(users).toEqual([userProfile]);
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/users`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed-admin-token');
    request.flush([userProfile]);
  });

  it('deletes a user by encoded id', () => {
    service.startSession({
      ...userProfile,
      isAdmin: true,
    }, 'signed-admin-token');
    let completed = false;
    service.delete('user/1').subscribe(() => {
      completed = true;
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/users/user%2F1`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed-admin-token');
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(completed).toBe(true);
  });

  it('updates the signed-in user profile and refreshes the auth state', () => {
    service.startSession(userProfile, 'signed-user-token');
    const updatedUser = { ...userProfile, nom: 'Byron' };

    service.updateProfile({ nom: 'Byron' }).subscribe((user) => {
      expect(user).toEqual(updatedUser);
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/users/me`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ nom: 'Byron' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed-user-token');
    request.flush(updatedUser);

    expect(TestBed.inject(Store).selectSnapshot(AuthState.user)).toEqual(updatedUser);
    expect(sessionStorage.getItem(USER_TOKEN_KEY)).toBe('signed-user-token');
  });

  it('changes the password with the signed-in user token', () => {
    service.startSession(userProfile, 'signed-user-token');
    let completed = false;

    service.changePassword('current-pass', 'new-pass-123').subscribe({
      complete: () => {
        completed = true;
      },
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/users/me/password`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      currentPassword: 'current-pass',
      newPassword: 'new-pass-123',
    });
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed-user-token');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('posts credentials to the fictitious authentication endpoint', () => {
    const credentials: UserCredentials = {
      email: userProfile.email,
      password: 'password123',
    };

    service.authenticate(credentials).subscribe((authentication) => {
      expect(authentication).toEqual({
        accessToken: 'signed-access-token',
        user: userProfile,
      });
    });

    const request = httpTesting.expectOne(`${apiEndpoint}/auth/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(credentials);
    request.flush({ accessToken: 'signed-access-token', user: userProfile });
  });

  it('tracks a regular-user session and clears it on logout', () => {
    const store = TestBed.inject(Store);
    service.startSession(userProfile, 'signed-access-token', 'signed-refresh-token');
    expect(service.isAuthenticated()).toBe(true);
    expect(store.selectSnapshot(AuthState.isAuthenticated)).toBe(true);
    expect(store.selectSnapshot(AuthState.user)).toEqual(userProfile);
    expect(store.selectSnapshot(AuthState.username)).toBe(userProfile.login);
    expect(store.selectSnapshot(AuthState.accessToken)).toBe('signed-access-token');
    expect(store.selectSnapshot(AuthState.refreshToken)).toBe('signed-refresh-token');

    service.endSession();

    expect(service.isAuthenticated()).toBe(false);
    expect(store.selectSnapshot(AuthState.isAuthenticated)).toBe(false);
    expect(store.selectSnapshot(AuthState.user)).toBeNull();
    expect(store.selectSnapshot(AuthState.username)).toBeNull();
    expect(store.selectSnapshot(AuthState.accessToken)).toBeNull();
    expect(store.selectSnapshot(AuthState.refreshToken)).toBeNull();
    expect(service.hasAdminToken()).toBe(false);
  });
});
