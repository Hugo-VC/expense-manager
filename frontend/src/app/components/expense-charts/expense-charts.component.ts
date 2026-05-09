import {
  AfterViewInit,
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
import { MatCardModule } from '@angular/material/card';
import Chart from 'chart.js/auto';
import { ExpenseService } from '../../services/expense.service';
import { Expense } from '../../models/expense.model';
import { ExpenseStatisticsComponent } from '../expense-statistics/expense-statistics.component';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-expense-charts',
  standalone: true,
  imports: [CommonModule, MatCardModule, ExpenseStatisticsComponent],
  templateUrl: './expense-charts.component.html',
  styleUrls: ['./expense-charts.component.scss'],
})
export class ExpenseChartsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('barCanvas') barCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('pieCanvas') pieCanvas?: ElementRef<HTMLCanvasElement>;

  /** Alineado con el resumen: tipografía clara, sin negrita */
  private readonly chartFont = {
    family: 'Roboto, "Helvetica Neue", sans-serif',
    size: 14,
    weight: 'normal' as const,
  };

  private barChart?: Chart;
  private pieChart?: Chart;

  private labels: string[] = [];
  private values: number[] = [];

  private allExpenses: Expense[] = [];

  selectedTipoId: 1 | 2 = 1;

  private viewReady = false;
  private readonly theme = inject(ThemeService);

  constructor(
    private expenseService: ExpenseService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {}

  ngOnInit(): void {
    this.loadExpenseCharts();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.tryRenderCharts();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  private readonly _themeEffect = effect(() => {
    // Re-render charts when theme changes (browser only).
    this.theme.theme();
    this.tryRenderCharts();
  });

  private loadExpenseCharts(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.expenseService.getMyExpenses().subscribe({
      next: (data) => {
        this.allExpenses = data?.expenses || [];
        this.recomputeCharts();
        this.tryRenderCharts();
      },
      error: (err) => {
        console.error('Error cargando datos para gráficos:', err);
        this.allExpenses = [];
        this.labels = [];
        this.values = [];
        this.tryRenderCharts();
      },
    });
  }

  setTipo(tipoId: 1 | 2): void {
    this.selectedTipoId = tipoId;
    this.recomputeCharts();
    this.tryRenderCharts();
  }

  private recomputeCharts(): void {
    const filtered = this.allExpenses.filter(
      (e) => Number(e.category?.id) === this.selectedTipoId,
    );

    const byCategory = new Map<string, number>();
    for (const t of filtered) {
      const name = t.expenseCategory?.name?.trim() || 'Otros';
      const amount = typeof t.amount === 'number' ? Math.abs(t.amount) : 0;
      byCategory.set(name, (byCategory.get(name) || 0) + amount);
    }

    const sorted = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
    this.labels = sorted.map(([k]) => k);
    this.values = sorted.map(([, v]) => Number(v.toFixed(2)));
  }

  private tryRenderCharts(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!this.viewReady) return;
    if (!this.barCanvas?.nativeElement || !this.pieCanvas?.nativeElement) return;

    const isDark = this.theme.theme() === 'dark';
    const textColor = isDark ? '#e9ecef' : '#333';
    const gridColor = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.06)';

    const labels = this.labels.length ? this.labels : ['Sin datos'];
    const values = this.values.length ? this.values : [0];

    this.destroyCharts();

    const palette = this.makePalette(labels.length);

    this.barChart = new Chart(this.barCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: this.selectedTipoId === 1 ? 'Gastos (€)' : 'Ingresos (€)',
            data: values,
            backgroundColor: palette,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text:
              this.selectedTipoId === 1
                ? 'Gastos por categoría (barras)'
                : 'Ingresos por categoría (barras)',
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

    this.pieChart = new Chart(this.pieCanvas.nativeElement, {
      type: 'pie',
      data: {
        labels,
        datasets: [
          {
            label: this.selectedTipoId === 1 ? 'Gastos (€)' : 'Ingresos (€)',
            data: values,
            backgroundColor: palette,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: this.chartFont,
              color: textColor,
            },
          },
          title: {
            display: true,
            text:
              this.selectedTipoId === 1
                ? 'Gastos por categoría (circular)'
                : 'Ingresos por categoría (circular)',
            font: this.chartFont,
            color: textColor,
          },
        },
      },
    });
  }

  private destroyCharts(): void {
    if (this.barChart) {
      this.barChart.destroy();
      this.barChart = undefined;
    }
    if (this.pieChart) {
      this.pieChart.destroy();
      this.pieChart = undefined;
    }
  }

  private makePalette(n: number): string[] {
    const base = [
      '#2563eb',
      '#ef4444',
      '#22c55e',
      '#f59e0b',
      '#8b5cf6',
      '#06b6d4',
      '#ec4899',
      '#84cc16',
      '#f97316',
      '#14b8a6',
    ];
    const out: string[] = [];
    for (let i = 0; i < n; i++) out.push(base[i % base.length]);
    return out;
  }
}
