import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';
import { UserProfile, UserProfileUpdate, UserService } from '../../services/user.service';
import { AuthState } from '../../store/auth.state';

type ProfileField = keyof Pick<UserProfile, 'login' | 'nom' | 'prenom' | 'email' | 'telephone'>;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-account',
  styleUrl: './account.css',
  templateUrl: './account.html',
})
export class Account {
  private readonly store = inject(Store);
  private readonly userService = inject(UserService);
  readonly user = signal(this.store.selectSnapshot(AuthState.user));
  readonly editingField = signal<ProfileField | null>(null);
  readonly editValue = signal('');
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly fields: { key: ProfileField; label: string; inputType: string }[] = [
    { key: 'login', label: 'Identifiant', inputType: 'text' },
    { key: 'nom', label: 'Nom', inputType: 'text' },
    { key: 'prenom', label: 'Prénom', inputType: 'text' },
    { key: 'email', label: 'Adresse e-mail', inputType: 'email' },
    { key: 'telephone', label: 'Téléphone', inputType: 'tel' },
  ];

  editField(key: ProfileField): void {
    const user = this.user();
    if (!user || this.isSaving()) {
      return;
    }
    this.errorMessage.set('');
    this.successMessage.set('');
    this.editValue.set(user[key]);
    this.editingField.set(key);
  }

  cancelEdit(): void {
    if (!this.isSaving()) {
      this.editingField.set(null);
      this.errorMessage.set('');
    }
  }

  updateEditValue(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.editValue.set(event.target.value);
    }
  }

  saveField(key: ProfileField): void {
    if (this.isSaving() || this.editingField() !== key) {
      return;
    }

    const value = this.editValue().trim();
    if (key !== 'telephone' && value.length === 0) {
      this.errorMessage.set('Ce champ ne peut pas être vide.');
      return;
    }
    if (key === 'login' && value.length < 3) {
      this.errorMessage.set('L’identifiant doit contenir au moins 3 caractères.');
      return;
    }
    if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      this.errorMessage.set('Saisissez une adresse e-mail valide.');
      return;
    }

    const update: UserProfileUpdate = { [key]: value };
    this.isSaving.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.userService.updateProfile(update).subscribe({
      next: (user) => {
        this.user.set(user);
        this.editingField.set(null);
        this.isSaving.set(false);
        this.successMessage.set('Les modifications ont été enregistrées.');
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        const message =
          error instanceof HttpErrorResponse ? error.error?.message : null;
        this.errorMessage.set(
          typeof message === 'string'
            ? message
            : 'Impossible d’enregistrer cette modification.',
        );
      },
    });
  }
}
