import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./components/login/login.component').then(m => m.LoginComponent) },
  { path: 'dashboard', loadComponent: () => import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'register', loadComponent: () => import('./components/register/register.component').then(m => m.RegisterComponent) },
  { path: 'expenses/new', loadComponent: () => import('./components/expense-form/expense-form.component').then(m => m.ExpenseFormComponent) },
  { path: 'expenses/list', loadComponent: () => import('./components/expense-list/expense-list.component').then(m => m.ExpenseListComponent) },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];
