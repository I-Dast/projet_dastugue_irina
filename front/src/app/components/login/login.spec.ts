import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideStore } from '@ngxs/store';
import { Login } from './login';
import { UserService } from '../../services/user.service';
import { AuthState } from '../../store/auth.state';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideStore([AuthState]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('does not send empty credentials', () => {
    component.submit();

    expect(component.form.touched).toBe(true);
    expect(component.isSubmitting()).toBe(false);
  });

  it('authenticates and navigates to the pollution list', () => {
    component.form.setValue({ email: 'ada@example.com', password: 'password123' });

    const router = TestBed.inject(Router);
    const userService = TestBed.inject(UserService);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    component.submit();

    const request = httpTesting.expectOne('http://localhost:3000/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'ada@example.com',
      password: 'password123',
    });
    request.flush({
      accessToken: 'signed-access-token',
      refreshToken: 'signed-refresh-token',
      user: {
        id: 1,
        login: 'ada.lovelace',
        nom: 'Lovelace',
        prenom: 'Ada',
        email: 'ada@example.com',
        telephone: '',
        isAdmin: false,
      },
    });

    expect(navigateSpy).toHaveBeenCalledWith('/pollutions');
    expect(userService.isAuthenticated()).toBe(true);
    expect(component.isSubmitting()).toBe(false);
  });

  it('shows the authentication error returned by the API', () => {
    component.form.setValue({ email: 'ada@example.com', password: 'wrong-password' });
    component.submit();

    const request = httpTesting.expectOne('http://localhost:3000/api/auth/login');
    request.flush(
      { message: 'Login ou mot de passe incorrect.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(component.errorMessage()).toBe('Login ou mot de passe incorrect.');
  });
});
