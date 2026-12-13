import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { UserService, UserProfile } from '../../services/user.service';

@Component({
  selector: 'app-profile-edit-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule
  ],
  template: `
    <h2 mat-dialog-title>Editar perfil</h2>
    <mat-dialog-content>
      @if (error()) {
        <div class="alert-error">{{ error() }}</div>
      }
      <form [formGroup]="form" class="form-col">
      <mat-form-field appearance="outline" class="full">
        <mat-label>Nombre</mat-label>
        <input matInput formControlName="name" autocomplete="name" />
        @if (form.controls.name.hasError('required')) {
          <mat-error>El nombre es obligatorio</mat-error>
        }
      </mat-form-field>
      <mat-form-field appearance="outline" class="full">
        <mat-label>Email</mat-label>
        <input matInput type="email" formControlName="email" autocomplete="email" />
        @if (form.controls.email.hasError('required')) {
          <mat-error>El email es obligatorio</mat-error>
        }
        @if (form.controls.email.hasError('email')) {
          <mat-error>Email no válido</mat-error>
        }
      </mat-form-field>
      <mat-form-field appearance="outline" class="full">
        <mat-label>Contraseña actual</mat-label>
        <input
          matInput
          type="password"
          formControlName="currentPassword"
          autocomplete="current-password" />
        <mat-hint>Obligatoria si cambias el email o la contraseña</mat-hint>
      </mat-form-field>
      <mat-form-field appearance="outline" class="full">
        <mat-label>Nueva contraseña</mat-label>
        <input
          matInput
          type="password"
          formControlName="newPassword"
          autocomplete="new-password" />
        <mat-hint>Al menos 8 caracteres y hasta 72 bytes.</mat-hint>
        @if (form.controls.newPassword.hasError('minlength')) {
          <mat-error>La contraseña debe tener al menos 8 caracteres.</mat-error>
        }
      </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close(false)">Cancelar</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="form.invalid || saving() || loading()"
        (click)="save()">
        {{ saving() ? 'Guardando…' : 'Guardar' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .form-col {
        display: flex;
        flex-direction: column;
        min-width: min(100%, 360px);
        padding-top: 0.25rem;
      }
      .full {
        width: 100%;
      }
      .alert-error {
        color: var(--mat-sys-error, #b3261e);
        font-size: 0.875rem;
        margin-bottom: 0.5rem;
      }
    `
  ]
})
export class ProfileEditDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  readonly dialogRef = inject(MatDialogRef<ProfileEditDialogComponent, boolean>);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  private initialEmail = '';

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    currentPassword: [''],
    newPassword: ['', Validators.minLength(8)]
  });

  ngOnInit(): void {
    this.userService.getProfile().subscribe({
      next: (u: UserProfile) => {
        this.initialEmail = u.email;
        this.form.patchValue({ name: u.name, email: u.email });
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el perfil.');
        this.loading.set(false);
      }
    });
  }

  save(): void {
    if (this.form.invalid) {
      return;
    }
    const v = this.form.getRawValue();
    const emailChanged = v.email.trim().toLowerCase() !== this.initialEmail.toLowerCase();
    const passwordChange = (v.newPassword ?? '').length > 0;

    if (emailChanged || passwordChange) {
      if (!v.currentPassword) {
        this.error.set('Indica tu contraseña actual para cambiar el email o la contraseña.');
        return;
      }
    }

    this.error.set(null);
    this.saving.set(true);

    const payload: {
      name: string;
      email: string;
      currentPassword?: string;
      newPassword?: string;
    } = {
      name: v.name.trim(),
      email: v.email.trim()
    };

    if (v.currentPassword) {
      payload.currentPassword = v.currentPassword;
    }
    if (passwordChange) {
      payload.newPassword = v.newPassword;
    }

    this.userService.updateProfile(payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.saving.set(false);
        const msg =
          err?.error?.message ??
          (typeof err?.error === 'string' ? err.error : null) ??
          'No se pudo actualizar el perfil.';
        this.error.set(msg);
      }
    });
  }
}
