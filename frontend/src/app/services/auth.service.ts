import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { catchError, map, Observable, throwError, tap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:8080/api/auth';
  private tokenKey = 'authToken';

  constructor(private http: HttpClient) {}

  login(email: string, password: string) {
    return this.http.post<{token: string}>('http://localhost:8080/api/auth/login', { email, password })
      .pipe(
        tap(response => {
          if (response.token) {
            if (typeof localStorage !== 'undefined') {
              localStorage.setItem('token', response.token);
            }
            console.log('Token guardado en localStorage:', response.token);
          }
        })
      );
  }

  register(name: string, email: string, password: string): Observable<boolean> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/register`, { name, email, password })
      .pipe(
        map(() => true),
        catchError(err => {
          console.error('Error en AuthService:', err);
          return throwError(() => err);
        })
      );
  }

  // Obtener token
  getToken(): string | null {
    return typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  }

  // Cerrar sesión
  logout() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(this.tokenKey);
    }
  }

  // Crear headers con token para peticiones protegidas
  getAuthHeaders(): HttpHeaders {
    const token = this.getToken();
    if (token) {
      return new HttpHeaders({
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      });
    } else {
      return new HttpHeaders({ 'Content-Type': 'application/json' });
    }
  }
}
