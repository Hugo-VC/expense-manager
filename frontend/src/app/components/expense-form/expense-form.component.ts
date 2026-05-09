import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { ExpenseService } from '../../services/expense.service';
import { Expense } from '../../models/expense.model';
import { NavbarComponent } from '../navbar/navbar.component';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    NavbarComponent
  ],
  templateUrl: './expense-form.component.html',
  styleUrls: ['./expense-form.component.scss']
})
export class ExpenseFormComponent implements OnInit {

  expenseForm: FormGroup;
  submitting = false;
  errorMessage = '';

  // ✅ categorías fijas
  categories = [
    { id: 1, name: 'Gasto' },
    { id: 2, name: 'Ingreso' }
  ];

  expenseCategories: any[] = [];

  constructor(
    private fb: FormBuilder,
    private expenseService: ExpenseService,
    private router: Router
  ) {
    this.expenseForm = this.fb.group({
      description: ['', [Validators.required, Validators.maxLength(50)]],
      amount: ['', [Validators.required, Validators.pattern(/^-?\d+(\.\d{1,2})?$/)]],
      date: ['', Validators.required],
      categoryId: ['', Validators.required],
      expenseCategoryId: [{ value: null, disabled: true }] // ✅ opcional (deshabilitada hasta elegir tipo)
    });
  }

  ngOnInit(): void {
    // Cuando se cambie el "Tipo" (gasto/ingreso), habilitamos el select de categoría y cargamos opciones filtradas.
    this.expenseForm.get('categoryId')?.valueChanges.subscribe((tipoId: any) => {
      const expenseCategoryControl = this.expenseForm.get('expenseCategoryId');
      expenseCategoryControl?.setValue(null);
      this.expenseCategories = [];

      const parsedTipoId = typeof tipoId === 'string' ? Number(tipoId) : tipoId;
      if (!parsedTipoId) {
        expenseCategoryControl?.disable();
        return;
      }

      expenseCategoryControl?.enable();
      this.loadExpenseCategories(parsedTipoId);
    });
  }


  submit(): void {
    if (this.expenseForm.invalid) return;

    this.submitting = true;
    this.errorMessage = '';

    const formValue = this.expenseForm.value;
    const expenseCategoryId = formValue.expenseCategoryId;

    // ✅ Construimos correctamente el objeto Expense
    const categoryId = Number(formValue.categoryId);
    const expenseCategory =
      expenseCategoryId !== null && expenseCategoryId !== undefined
        ? {
            id: Number(expenseCategoryId),
            name:
              this.expenseCategories.find(c => c.id === Number(expenseCategoryId))?.name ??
              '',
          }
        : null;

    const expense: Expense = {
      description: formValue.description,
      amount: parseFloat(formValue.amount),
      date: formValue.date,
      category: { id: categoryId, name: this.getCategoryName(categoryId) },
      user: null,
      expenseCategory
    };

    this.expenseService.createExpense(expense).subscribe({
      next: () => {
        this.submitting = false;
        alert('✅ Transacción guardada correctamente');
        this.router.navigate(['/expenses/list']); // redirige al listado
      },
      error: err => {
        this.submitting = false;
        // Si el token es inválido o no está, el backend suele devolver 401.
        // Para 403 no eliminamos el token: evita "perderlo" si el motivo no es auth.
        if (err?.status === 401) {
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('token');
          }
          this.router.navigate(['/login']);
          this.errorMessage = 'Sesión inválida. Inicia sesión de nuevo.';
          return;
        }

        const status = err?.status;
        this.errorMessage = err?.error?.message || err?.error || `❌ Error al crear la transacción (HTTP ${status})`;
        console.error('Error creando transacción:', err);
      }
    });
  }

  private getCategoryName(id: number | string): string {
    const parsedId = typeof id === 'string' ? Number(id) : id;
    const cat = this.categories.find(c => c.id === parsedId);
    return cat ? cat.name : '';
  }

  loadExpenseCategories(tipoId: number): void {
    this.expenseService.getExpenseCategoriesByTipoId(tipoId).subscribe({
      next: (data) => {
        this.expenseCategories = data;
      },
      error: err => console.error('Error cargando categorías por tipo', err)
    });
}



  
}
