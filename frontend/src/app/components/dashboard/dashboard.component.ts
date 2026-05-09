import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../navbar/navbar.component';
import { ExpenseSummaryComponent } from '../expense-summary/expense-summary.component';
import { ExpenseChartsComponent } from '../expense-charts/expense-charts.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, NavbarComponent, ExpenseSummaryComponent, ExpenseChartsComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent {
  /** Oculta gráficos e indicadores hasta que haya al menos una transacción. */
  hasTransactions = false;

  onHasTransactionsChange(has: boolean): void {
    this.hasTransactions = has;
  }
}
