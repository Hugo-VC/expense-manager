import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  effect,
  Inject,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import Chart from 'chart.js/auto';
import { ExpenseService } from '../../services/expense.service';
import { Expense } from '../../models/expense.model';
import {
  aggregateGastosIngresosByDayInMonth,
  aggregateGastosIngresosByMonthInYear,
  computeExpenseStatistics,
  currentYearMonthString,
  defaultPeriodRange,
  ExpenseStatistics,
} from '../../utils/expense-statistics.utils';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-expense-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule],
  templateUrl: './expense-statistics.component.html',
  styleUrls: ['./expense-statistics.component.scss'],
})
export class ExpenseStatisticsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('lineCanvas') lineCanvas?: ElementRef<HTMLCanvasElement>;

  transactions: Expense[] = [];
  stats: ExpenseStatistics | null = null;

  periodFrom = '';
  periodTo = '';

  lineMode: 'year' | 'month' = 'year';
  selectedYear = new Date().getFullYear();
  selectedYearMonth = '';

  private lineChart?: Chart;
  private lineViewReady = false;
  private readonly theme = inject(ThemeService);

  private readonly _themeEffect = effect(() => {
    this.theme.theme();
    this.tryRenderLineChart();
  });

  private readonly chartFont = {
    family: 'Roboto, "Helvetica Neue", sans-serif',
    size: 14,
    weight: 'normal' as const,
  };

  constructor(
    private expenseService: ExpenseService,
    private cd: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: object,
  ) {}

  ngOnInit(): void {
    const r = defaultPeriodRange();
    this.periodFrom = r.from;
    this.periodTo = r.to;
    this.selectedYearMonth = currentYearMonthString();
    this.refreshStats();
    this.load();
  }

  ngAfterViewInit(): void {
    this.lineViewReady = true;
    this.tryRenderLineChart();
  }

  ngOnDestroy(): void {
    this.lineChart?.destroy();
    this.lineChart = undefined;
  }

  private load(): void {
    this.expenseService.getMyExpenses().subscribe({
      next: (res) => {
        this.transactions = res.expenses || [];
        this.refreshStats();
        this.cd.detectChanges();
        this.tryRenderLineChart();
      },
      error: (err) => {
        console.error('Error al cargar transacciones (indicadores):', err);
        this.transactions = [];
        this.refreshStats();
        this.cd.detectChanges();
        this.tryRenderLineChart();
      },
    });
  }

  onPeriodChange(): void {
    this.refreshStats();
  }

  setLineMode(mode: 'year' | 'month'): void {
    this.lineMode = mode;
    this.tryRenderLineChart();
  }

  onLineYearChange(value: string | number): void {
    const n = typeof value === 'number' ? value : parseInt(String(value), 10);
    this.selectedYear = Number.isFinite(n) ? n : new Date().getFullYear();
    this.tryRenderLineChart();
  }

  onLineMonthPickerChange(): void {
    this.tryRenderLineChart();
  }

  private refreshStats(): void {
    this.stats = computeExpenseStatistics(this.transactions, this.periodFrom, this.periodTo);
  }

  private tryRenderLineChart(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!this.lineViewReady) return;
    const canvas = this.lineCanvas?.nativeElement;
    if (!canvas) return;

    const isDark = this.theme.theme() === 'dark';
    const textColor = isDark ? '#e9ecef' : '#333';
    const gridColor = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.06)';

    this.lineChart?.destroy();
    this.lineChart = undefined;

    let labels: string[];
    let gastos: number[];
    let ingresos: number[];
    let title: string;

    if (this.lineMode === 'year') {
      const data = aggregateGastosIngresosByMonthInYear(this.transactions, this.selectedYear);
      labels = data.labels;
      gastos = data.gastos;
      ingresos = data.ingresos;
      title = `Gastos e ingresos por mes (${this.selectedYear})`;
    } else {
      const parts = this.selectedYearMonth?.split('-');
      const y = parts?.length ? parseInt(parts[0], 10) : NaN;
      const m = parts?.length ? parseInt(parts[1], 10) : NaN;
      if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
        labels = ['—'];
        gastos = [0];
        ingresos = [0];
        title = 'Gastos e ingresos por día';
      } else {
        const data = aggregateGastosIngresosByDayInMonth(this.transactions, y, m);
        labels = data.labels;
        gastos = data.gastos;
        ingresos = data.ingresos;
        title = `Gastos e ingresos por día (${String(m).padStart(2, '0')}/${y})`;
      }
    }

    this.lineChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Gastos',
            data: gastos,
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            tension: 0.25,
            fill: false,
            pointRadius: 3,
            pointHoverRadius: 5,
          },
          {
            label: 'Ingresos',
            data: ingresos,
            borderColor: '#16a34a',
            backgroundColor: 'rgba(22, 163, 74, 0.08)',
            tension: 0.25,
            fill: false,
            pointRadius: 3,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: this.chartFont, color: textColor, usePointStyle: true },
          },
          title: {
            display: true,
            text: title,
            font: this.chartFont,
            color: textColor,
          },
        },
        scales: {
          x: {
            ticks: { font: this.chartFont, color: textColor },
            grid: { color: gridColor },
          },
          y: {
            beginAtZero: true,
            ticks: {
              font: this.chartFont,
              color: textColor,
              callback: (v) => `${v} €`,
            },
            grid: { color: gridColor },
          },
        },
      },
    });
  }
}
