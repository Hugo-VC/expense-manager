import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Expense } from '../models/expense.model';
import { ExpenseResponse } from '../models/expense-response.model';

@Injectable({
  providedIn: 'root'
})
export class ExpenseService {
  private apiUrl = 'http://localhost:8080/api/expenses';

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token =
      typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    // No enviamos Authorization si no hay token para evitar "Bearer ''"
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return new HttpHeaders(headers);
  }

  getMyExpenses(): Observable<ExpenseResponse> {
    return this.http.get<ExpenseResponse>(
      `${this.apiUrl}/me`,
      { headers: this.getAuthHeaders() }
    );
  }

  createExpense(expense: Expense): Observable<Expense> {
    return this.http.post<Expense>(
      this.apiUrl,
      expense,
      { headers: this.getAuthHeaders() }
    );
  }

  deleteExpense(id: number) {
    return this.http.delete<void>(
      `${this.apiUrl}/${id}`,
      { headers: this.getAuthHeaders() }
    );
  }

  updateExpense(id: number, expense: any): Observable<any> {
    return this.http.put(
      `${this.apiUrl}/${id}`,
      expense,
      { headers: this.getAuthHeaders() }
    );
  }

  getCategories(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/categories`);
  }

  getExpenseCategories(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/expense-categories`,
      { headers: this.getAuthHeaders() }
    );
  }

  getExpenseCategoriesByTipoId(tipoId: number): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/expense-categories?tipoId=${tipoId}`,
      { headers: this.getAuthHeaders() }
    );
  }



}