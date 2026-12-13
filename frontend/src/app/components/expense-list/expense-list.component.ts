import { Component, OnInit, ChangeDetectorRef, ViewChild, AfterViewInit } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { CommonModule, NgClass } from '@angular/common';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { ExpenseService } from '../../services/expense.service';
import { FinancialReportPdfService } from '../../services/financial-report-pdf.service';
import { TransactionsExcelExportService } from '../../services/transactions-excel-export.service';
import { Expense } from '../../models/expense.model';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { NavbarComponent } from "../navbar/navbar.component";

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatIconModule,
    NgClass,
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    MatPaginatorModule,
    NavbarComponent
  ],
  templateUrl: './expense-list.component.html',
  styleUrls: ['./expense-list.component.scss']
})
export class ExpenseListComponent implements OnInit, AfterViewInit {
  transactions: Expense[] = [];
  dataSource = new MatTableDataSource<Expense>([]);
  displayedColumns = ['description', 'category', 'amount', 'date', 'actions'];

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  searchQuery: string = '';
  noTransactions = false;

  editingTransaction: any = null;
  editForm!: FormGroup;
  editExpenseCategories: any[] = [];

  // ✅ Categorías fijas
  categories = [
    { id: 1, name: 'Gasto' },
    { id: 2, name: 'Ingreso' }
  ];

  // paginacion
  pageSize = 6;
  pageIndex = 0;

  // ✅ Ordenación
  orderBy: 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc' = 'dateDesc';

  listPdfLoading = false;
  listExcelLoading = false;

  constructor(
    private expenseService: ExpenseService,
    private pdfReport: FinancialReportPdfService,
    private excelExport: TransactionsExcelExportService,
    private router: Router,
    private cd: ChangeDetectorRef,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.loadTransactions();

    // ✅ Filtro personalizado
    this.dataSource.filterPredicate = (data: Expense, filter: string): boolean => {
      const normalizedFilter = filter.trim().toLowerCase();
      const descriptionMatch = data.description?.toLowerCase().includes(normalizedFilter) ?? false;
      const categoryMatch = data.category?.name?.toLowerCase().includes(normalizedFilter) ?? false;
      return descriptionMatch || categoryMatch;
    };
  }

  ngAfterViewInit(): void {
    // ✅ Configurar paginador una vez que Angular lo haya renderizado
    this.dataSource.paginator = this.paginator;
  }

  loadTransactions(): void {
    this.expenseService.getMyExpenses().subscribe({
      next: (data) => {
        this.transactions = (data?.expenses || []).sort((a, b) => {
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        });

        // ✅ Actualizar datasource y paginador
        this.dataSource.data = this.transactions;

        if (this.paginator) {
          this.dataSource.paginator = this.paginator;
          this.paginator.pageSize = 6; // ✅ máximo 6 elementos por página
          this.paginator.length = this.transactions.length;
        }

        this.noTransactions = this.transactions.length === 0;
        this.cd.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar transacciones:', err);
        this.dataSource.data = [];
        this.transactions = [];
        this.noTransactions = true;
        this.cd.detectChanges();
      }
    });
  }

  applyFilter(): void {
    this.dataSource.filter = this.searchQuery.trim().toLowerCase();
    this.pageIndex = 0;
    this.applySorting();
  }


  deleteExpense(id: number): void {
    if (confirm('¿Seguro que quieres eliminar esta transacción?')) {
      this.expenseService.deleteExpense(id).subscribe({
        next: () => {
          this.transactions = this.transactions.filter(t => t.id !== id);
          this.dataSource.data = this.transactions;
          this.noTransactions = this.transactions.length === 0;

          // ✅ Mantener el paginador sincronizado
          if (this.paginator) {
            this.paginator.length = this.transactions.length;
          }

          this.cd.detectChanges();
        },
        error: err => {
          console.error('Error al eliminar transacción:', err);
        }
      });
    }
  }

  openExpenseForm(): void {
    this.router.navigate(['/expenses/new']);
  }

  downloadTransactionsPdf(): void {
    this.listPdfLoading = true;
    this.pdfReport
      .downloadTransactionsListPdf(this.transactions)
      .pipe(
        finalize(() => {
          this.listPdfLoading = false;
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        error: (err) => console.error('Error al generar el PDF de transacciones:', err),
      });
  }

  async downloadTransactionsExcel(): Promise<void> {
    this.listExcelLoading = true;
    try {
      await this.excelExport.exportTransactions(this.transactions);
    } catch (err) {
      console.error('Error al exportar a Excel:', err);
    } finally {
      this.listExcelLoading = false;
      this.cd.markForCheck();
    }
  }

  openEditForm(transaction: any): void {
    this.editingTransaction = transaction;

    this.editForm = this.fb.group({
      description: [transaction.description, Validators.required],
      categoryId: [Number(transaction.category?.id) || '', Validators.required],
      amount: [transaction.amount, Validators.required],
      date: [transaction.date, Validators.required],
      expenseCategoryId: [{ value: transaction.expenseCategory?.id ?? null, disabled: true }],
    });

    // Habilitar + cargar categorías según tipo (gasto/ingreso)
    this.editForm.get('categoryId')?.valueChanges.subscribe((tipoId: any) => {
      const ctrl = this.editForm.get('expenseCategoryId');
      ctrl?.setValue(null);
      this.editExpenseCategories = [];

      const parsedTipoId = typeof tipoId === 'string' ? Number(tipoId) : tipoId;
      if (!parsedTipoId) {
        ctrl?.disable();
        return;
      }

      ctrl?.enable();
      this.loadEditExpenseCategories(parsedTipoId);
    });

    // Carga inicial en base al tipo actual de la transacción
    const currentTipoId = Number(transaction.category?.id);
    if (currentTipoId) {
      this.editForm.get('expenseCategoryId')?.enable();
      this.loadEditExpenseCategories(currentTipoId, transaction.expenseCategory?.id ?? null);
    }

    this.cd.detectChanges();
  }

  private loadEditExpenseCategories(tipoId: number, selectedId: number | null = null): void {
    this.expenseService.getExpenseCategoriesByTipoId(tipoId).subscribe({
      next: (data) => {
        this.editExpenseCategories = data || [];
        if (selectedId !== null && selectedId !== undefined) {
          this.editForm.get('expenseCategoryId')?.setValue(selectedId);
        }
        this.cd.detectChanges();
      },
      error: (err) => console.error('Error cargando categorías (edición) por tipo', err),
    });
  }

  updateExpense(): void {
    if (this.editForm.valid && this.editingTransaction) {
      const expenseCategoryId = this.editForm.getRawValue().expenseCategoryId;
      const expenseCategory =
        expenseCategoryId !== null && expenseCategoryId !== undefined
          ? {
              id: Number(expenseCategoryId),
              name: this.editExpenseCategories.find(c => c.id === Number(expenseCategoryId))?.name ?? '',
            }
          : null;

      const updated = {
        ...this.editingTransaction,
        ...this.editForm.getRawValue(),
        category: this.categories.find(c => c.id === this.editForm.getRawValue().categoryId),
        expenseCategory
      };

      this.expenseService.updateExpense(updated.id, updated).subscribe({
        next: () => {
          this.transactions = this.transactions.map(t => t.id === updated.id ? updated : t);
          this.dataSource.data = this.transactions;
          this.closeEditForm();

          // ✅ Actualizar el paginador tras editar
          if (this.paginator) {
            this.paginator.length = this.transactions.length;
          }

          this.cd.detectChanges();
        },
        error: err => console.error('Error al actualizar transacción:', err)
      });
    }
  }

  closeEditForm(): void {
    this.editingTransaction = null;
  }

  get paginatedData(): Expense[] {
    const filtered = this.dataSource.filteredData;
    if (filtered.length <= this.pageSize) {
      return filtered;
    }
    const start = this.pageIndex * this.pageSize;
    const end = start + this.pageSize;
    return filtered.slice(start, end);
  }

  onPageChange(event: any): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  applySorting(): void {
    let sorted = [...this.transactions];

    switch (this.orderBy) {
      case 'dateDesc':
        sorted.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        break;

      case 'dateAsc':
        sorted.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        break;

      case 'amountDesc':
        sorted.sort((a, b) => b.amount - a.amount);
        break;

      case 'amountAsc':
        sorted.sort((a, b) => a.amount - b.amount);
        break;
    }

    this.dataSource.data = sorted;

    this.pageIndex = 0;
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }





}
