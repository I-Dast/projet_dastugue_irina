import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';
import { UserProfile, UserProfileUpdate, UserService } from '../../services/user.service';
import { AuthState } from '../../store/auth.state';

type ProfileField = keyof Pick<UserProfile, 'nom' | 'prenom' | 'email' | 'telephone'>;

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
  readonly isChangingPassword = signal(false);
  readonly passwordFormVisible = signal(false);
  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly fields: { key: ProfileField; label: string; inputType: string }[] = [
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

  editPassword(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.currentPassword.set('');
    this.newPassword.set('');
    this.showCurrentPassword.set(false);
    this.showNewPassword.set(false);
    this.passwordFormVisible.set(true);
  }

  cancelPasswordChange(): void {
    if (this.isChangingPassword()) {
      return;
    }
    this.passwordFormVisible.set(false);
    this.currentPassword.set('');
    this.newPassword.set('');
    this.showCurrentPassword.set(false);
    this.showNewPassword.set(false);
    this.errorMessage.set('');
  }

  toggleCurrentPasswordVisibility(): void {
    this.showCurrentPassword.update((visible) => !visible);
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword.update((visible) => !visible);
  }

  updateCurrentPassword(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.currentPassword.set(event.target.value);
    }
  }

  updateNewPassword(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.newPassword.set(event.target.value);
    }
  }

  changePassword(): void {
    if (this.isChangingPassword() || this.isSaving()) {
      return;
    }
    if (!this.currentPassword()) {
      this.errorMessage.set('Saisissez votre mot de passe actuel.');
      return;
    }
    if (this.newPassword().length < 8) {
      this.errorMessage.set('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    this.isChangingPassword.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.userService
      .changePassword(this.currentPassword(), this.newPassword())
      .subscribe({
        next: () => {
          this.isChangingPassword.set(false);
          this.passwordFormVisible.set(false);
          this.currentPassword.set('');
          this.newPassword.set('');
          this.showCurrentPassword.set(false);
          this.showNewPassword.set(false);
          this.successMessage.set('Le mot de passe a été modifié.');
        },
        error: (error: unknown) => {
          this.isChangingPassword.set(false);
          const message =
            error instanceof HttpErrorResponse ? error.error?.message : null;
          this.errorMessage.set(
            typeof message === 'string'
              ? message
              : 'Impossible de modifier le mot de passe.',
          );
        },
      });
  }
}
