import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { CommonModule, NgClass } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs/operators';
import { ExpenseService } from '../../services/expense.service';
import { FinancialReportPdfService } from '../../services/financial-report-pdf.service';
import { DashboardExcelExportService } from '../../services/dashboard-excel-export.service';
import { Expense } from '../../models/expense.model';

@Component({
  selector: 'app-expense-summary',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule, NgClass],
  templateUrl: './expense-summary.component.html',
  styleUrls: ['./expense-summary.component.scss']
})
export class ExpenseSummaryComponent implements OnInit {
  /** Tras la primera respuesta del API (éxito o error). */
  dataLoaded = false;

  @Output() hasTransactionsChange = new EventEmitter<boolean>();

  transactions: Expense[] = [];

  totalIncome = 0;
  totalExpense = 0;
  balance = 0;

  // ✅ categorías fijas
  categories = [
    { id: 1, name: 'Gasto' },
    { id: 2, name: 'Ingreso' }
  ];

  pdfLoading = false;
  excelLoading = false;

  constructor(
    private expenseService: ExpenseService,
    private pdfReport: FinancialReportPdfService,
    private dashboardExcel: DashboardExcelExportService,
    private cd: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadTransactions();
  }

  loadTransactions(): void {
    this.expenseService.getMyExpenses().subscribe({
      next: (res) => {
        this.transactions = res.expenses || [];
        console.log('Datos recibidos del backend: ', res);
        this.calculateTotals(); // ✅ calcular totales aquí
        this.finishLoad();
      },
      error: (err) => {
        console.error('Error al cargar transacciones:', err);
        this.transactions = [];
        this.calculateTotals();
        this.finishLoad();
      },
    });
  }

  private finishLoad(): void {
    this.dataLoaded = true;
    this.hasTransactionsChange.emit(this.transactions.length > 0);
    this.cd.detectChanges();
  }

  private calculateTotals(): void {
    this.totalIncome = this.transactions
      .filter(t => t.category?.id === 2)
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);

    this.totalExpense = this.transactions
      .filter(t => t.category?.id === 1)
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);

    this.balance = this.totalIncome - this.totalExpense;
  }

  downloadPdf(): void {
    this.pdfLoading = true;
    this.pdfReport
      .generateAndDownload()
      .pipe(
        finalize(() => {
          this.pdfLoading = false;
          this.cd.markForCheck();
        }),
      )
      .subscribe({
        error: (err) => console.error('Error al generar el PDF:', err),
      });
  }

  async downloadExcel(): Promise<void> {
    this.excelLoading = true;
    try {
      await this.dashboardExcel.exportDashboard(this.transactions);
    } catch (err) {
      console.error('Error al exportar el informe a Excel:', err);
    } finally {
      this.excelLoading = false;
      this.cd.markForCheck();
    }
  }
}
