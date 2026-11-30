import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngxs/store';
import { Account } from './account';
import { AuthState } from '../../store/auth.state';
import { UserService } from '../../services/user.service';

describe('Account', () => {
  const profile = {
    id: 1,
    login: 'ada',
    nom: 'Lovelace',
    prenom: 'Ada',
    email: 'ada@example.com',
    telephone: '+33123456789',
    isAdmin: false,
  };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Account],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideStore([AuthState]),
      ],
    });
    TestBed.inject(UserService).startSession({
      ...profile,
      accessToken: 'signed-user-token',
    });
  });

  it('edits a profile field and displays the saved value', () => {
    const fixture = TestBed.createComponent(Account);
    const httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('ada');
    expect(fixture.nativeElement.querySelector('[aria-label="Modifier Identifiant"]')).toBeNull();

    const editButton: HTMLButtonElement =
      fixture.nativeElement.querySelector('[aria-label="Modifier Nom"]');
    editButton.click();
    fixture.detectChanges();

    const input: HTMLInputElement =
      fixture.nativeElement.querySelector('#profile-nom');
    input.value = 'Byron';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[aria-label="Enregistrer Nom"]').click();

    const request = httpTesting.expectOne(
      'http://localhost:3000/api/users/me',
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ nom: 'Byron' });
    request.flush({ ...profile, nom: 'Byron' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Byron');
    expect(fixture.nativeElement.textContent).toContain(
      'Les modifications ont été enregistrées.',
    );
    httpTesting.verify();
  });

  it('changes the password after entering the current and new passwords', () => {
    const fixture = TestBed.createComponent(Account);
    const httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[aria-label="Modifier le mot de passe"]').click();
    fixture.detectChanges();

    const currentPassword: HTMLInputElement =
      fixture.nativeElement.querySelector('#current-password');
    currentPassword.value = 'current-pass';
    currentPassword.dispatchEvent(new Event('input'));
    const newPassword: HTMLInputElement =
      fixture.nativeElement.querySelector('#new-password');
    newPassword.value = 'new-pass-123';
    newPassword.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.password-actions .field-action--save').click();
    const request = httpTesting.expectOne(
      'http://localhost:3000/api/users/me/password',
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      currentPassword: 'current-pass',
      newPassword: 'new-pass-123',
    });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#current-password')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Le mot de passe a été modifié.',
    );
    httpTesting.verify();
  });

  it('toggles visibility independently for both password fields', () => {
    const fixture = TestBed.createComponent(Account);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[aria-label="Modifier le mot de passe"]').click();
    fixture.detectChanges();

    const currentPassword: HTMLInputElement =
      fixture.nativeElement.querySelector('#current-password');
    const newPassword: HTMLInputElement =
      fixture.nativeElement.querySelector('#new-password');
    expect(currentPassword.type).toBe('password');
    expect(newPassword.type).toBe('password');

    fixture.nativeElement.querySelector(
      '[aria-label="Afficher le mot de passe actuel"]',
    ).click();
    fixture.detectChanges();

    expect(currentPassword.type).toBe('text');
    expect(newPassword.type).toBe('password');
    expect(
      fixture.nativeElement.querySelector(
        '[aria-label="Masquer le mot de passe actuel"]',
      ).getAttribute('aria-pressed'),
    ).toBe('true');

    fixture.nativeElement.querySelector(
      '[aria-label="Afficher le nouveau mot de passe"]',
    ).click();
    fixture.detectChanges();

    expect(newPassword.type).toBe('text');
  });
});
