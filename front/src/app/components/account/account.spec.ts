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
});
