import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { UserCredentials, UserService } from '../../services/user.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);

  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');

  goToSignup(): void {
    void this.router.navigateByUrl('/');
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    const credentials: UserCredentials = this.form.getRawValue();

    this.userService
      .authenticate(credentials)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (authentication) => {
          if (!authentication.accessToken || !authentication.user) {
            this.errorMessage.set('La connexion a échoué : aucun jeton reçu.');
            return;
          }

          this.userService.startSession(
            authentication.user,
            authentication.accessToken,
            authentication.refreshToken,
          );
          if (authentication.user.isAdmin) {
            void this.router.navigateByUrl('/admin/users');
            return;
          }

          void this.router.navigateByUrl('/pollutions');
        },
        error: (error: unknown) => {
          const message =
            error instanceof HttpErrorResponse ? error.error?.message : null;
          this.errorMessage.set(
            typeof message === 'string'
              ? message
              : 'Impossible de contacter le serveur. Vérifiez que l’API est démarrée.',
          );
        },
      });
  }
}
