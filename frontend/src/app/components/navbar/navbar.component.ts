import { Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ThemeService } from '../../services/theme.service';
import { UserService } from '../../services/user.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { ProfileEditDialogComponent } from '../profile-edit-dialog/profile-edit-dialog.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss']
})
export class NavbarComponent {
  private static formatHttpError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No hay conexión con el servidor (¿está el backend en marcha en el puerto 8080?).';
      }
      const body = err.error;
      if (body && typeof body === 'object' && 'message' in body) {
        const msg = (body as { message: unknown }).message;
        if (typeof msg === 'string' && msg.length > 0) {
          return msg;
        }
      }
      if (typeof body === 'string' && body.trim().length > 0) {
        return body.trim();
      }
      return `${fallback} (código HTTP ${err.status}).`;
    }
    return `${fallback} Inténtalo de nuevo.`;
  }

  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly userService = inject(UserService);
  readonly theme = inject(ThemeService);

  toggleTheme(): void {
    this.theme.toggle();
  }

  openProfileDialog(): void {
    this.dialog
      .open(ProfileEditDialogComponent, {
        width: '400px',
        maxWidth: '95vw',
        autoFocus: 'first-heading'
      })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          window.location.reload();
        }
      });
  }

  confirmResetTransactions(): void {
    const data: ConfirmDialogData = {
      title: 'Borrar todas las transacciones',
      message:
        'Se eliminarán todas tus transacciones de forma permanente. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar transacciones',
      cancelLabel: 'Cancelar',
      danger: true
    };
    this.dialog
      .open(ConfirmDialogComponent, { data, width: '400px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        this.userService.resetMyTransactions().subscribe({
          next: () => window.location.reload(),
          error: (err) =>
            alert(NavbarComponent.formatHttpError(err, 'No se pudieron borrar las transacciones.'))
        });
      });
  }

  confirmDeleteAccount(): void {
    const data: ConfirmDialogData = {
      title: 'Eliminar cuenta',
      message:
        'Se borrarán tu cuenta y todos tus datos, incluidas las transacciones. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar cuenta',
      cancelLabel: 'Cancelar',
      danger: true
    };
    this.dialog
      .open(ConfirmDialogComponent, { data, width: '400px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        this.userService.deleteAccount().subscribe({
          next: () => {
            localStorage.removeItem('token');
            this.router.navigate(['/login']);
          },
          error: (err) =>
            alert(NavbarComponent.formatHttpError(err, 'No se pudo eliminar la cuenta.'))
        });
      });
  }

  logout(): void {
    localStorage.removeItem('token');
    this.router.navigate(['/login']);
  }
}
