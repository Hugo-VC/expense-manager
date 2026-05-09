import { isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Observable, from, throwError } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { Expense } from '../models/expense.model';
import { ChartImagesService } from './chart-images.service';
import { ExpenseService } from './expense.service';
import {
  aggregateByExpenseCategoryName,
  aggregateGastosIngresosByDayInMonth,
  aggregateGastosIngresosByMonthInYear,
  computeExpenseStatistics,
  parseExpenseDate,
} from '../utils/expense-statistics.utils';

function formatEuro(n: number): string {
  return (
    n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
  );
}

/** Tamaños en mm en el PDF: más compactos y centrados en la página. */
const PDF_LINE_CHART_W_FACTOR = 0.72;
const PDF_LINE_CHART_H_MM = 48;
const PDF_CATEGORY_CHART_W_FACTOR = 0.72;
const PDF_CATEGORY_CHART_H_MM = 44;

@Injectable({ providedIn: 'root' })
export class FinancialReportPdfService {
  constructor(
    private expenseService: ExpenseService,
    private chartImages: ChartImagesService,
    @Inject(PLATFORM_ID) private platformId: object,
  ) {}

  /** Mismo orden que la app: resumen → indicadores → evolución → estadísticas por categoría (tablas + gráficas). */
  generateAndDownload(): Observable<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return throwError(() => new Error('El PDF solo está disponible en el navegador.'));
    }
    return this.expenseService.getMyExpenses().pipe(
      switchMap((res) => from(this.buildAndDownload(res.expenses ?? []))),
    );
  }

  private async buildAndDownload(expenses: Expense[]): Promise<void> {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const margin = 14;
    const pageW = doc.internal.pageSize.getWidth();
    const maxW = pageW - 2 * margin;
    let y = 18;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const stats = computeExpenseStatistics(expenses, '', '');

    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Informe financiero', margin, y);
    y += 9;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(90);
    doc.text(`Generado: ${now.toLocaleString('es-ES')}`, margin, y);
    y += 11;
    doc.setTextColor(0);

    const totalIncome = expenses
      .filter((t) => Number(t.category?.id) === 2)
      .reduce((s, t) => s + Math.abs(t.amount ?? 0), 0);
    const totalExpense = expenses
      .filter((t) => Number(t.category?.id) === 1)
      .reduce((s, t) => s + Math.abs(t.amount ?? 0), 0);
    const balance = totalIncome - totalExpense;

    y = this.sectionTitle(doc, 'Resumen financiero', margin, y);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Ingresos: ${formatEuro(totalIncome)}`, margin, y);
    y += 6;
    doc.text(`Gastos: ${formatEuro(totalExpense)}`, margin, y);
    y += 6;
    doc.text(`Balance: ${formatEuro(balance)}`, margin, y);
    y += 12;

    y = this.ensureSpace(doc, y, 55, margin);
    y = this.sectionTitle(doc, 'Indicadores', margin, y);
    const indBody: (string | number)[][] = [
      ['Gasto medio diario', stats.avgDailyExpense != null ? formatEuro(stats.avgDailyExpense) : '—'],
      ['Gasto medio mensual', stats.avgMonthlyExpense != null ? formatEuro(stats.avgMonthlyExpense) : '—'],
      [
        'Mes con más gasto',
        stats.monthMaxGasto
          ? `${formatEuro(stats.monthMaxGasto.total)} (${stats.monthMaxGasto.label})`
          : '—',
      ],
      [
        'Mes con más ingresos',
        stats.monthMaxIngreso
          ? `${formatEuro(stats.monthMaxIngreso.total)} (${stats.monthMaxIngreso.label})`
          : '—',
      ],
      [
        'Mayor gasto individual',
        stats.largestGasto
          ? `${formatEuro(stats.largestGasto.amount)} — ${stats.largestGasto.description} (${this.formatDateEs(stats.largestGasto.date)})`
          : '—',
      ],
    ];
    autoTable(doc, {
      startY: y,
      head: [['Indicador', 'Valor']],
      body: indBody,
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 2 },
    });
    y = this.tableFinalY(doc) + 12;

    const yearSeries = aggregateGastosIngresosByMonthInYear(expenses, currentYear);
    const imgYear = await this.chartImages.lineChartToDataUrl(
      yearSeries.labels,
      yearSeries.gastos,
      yearSeries.ingresos,
    );

    y = this.ensureSpace(doc, y, PDF_LINE_CHART_H_MM + 28, margin);
    y = this.sectionTitle(
      doc,
      `Evolución gastos e ingresos — año ${currentYear} (por mes)`,
      margin,
      y,
    );
    y += 4;
    const lineW = maxW * PDF_LINE_CHART_W_FACTOR;
    const lineX = margin + (maxW - lineW) / 2;
    doc.addImage(imgYear, 'PNG', lineX, y, lineW, PDF_LINE_CHART_H_MM);
    y += PDF_LINE_CHART_H_MM + 10;

    const monthSeries = aggregateGastosIngresosByDayInMonth(expenses, currentYear, currentMonth);
    const imgMonth = await this.chartImages.lineChartToDataUrl(
      monthSeries.labels,
      monthSeries.gastos,
      monthSeries.ingresos,
    );

    y = this.ensureSpace(doc, y, PDF_LINE_CHART_H_MM + 28, margin);
    const monthLabel = new Date(currentYear, currentMonth - 1, 1).toLocaleDateString('es-ES', {
      month: 'long',
      year: 'numeric',
    });
    y = this.sectionTitle(
      doc,
      `Evolución gastos e ingresos — ${monthLabel} (por día)`,
      margin,
      y,
    );
    y += 4;
    doc.addImage(imgMonth, 'PNG', lineX, y, lineW, PDF_LINE_CHART_H_MM);
    y += PDF_LINE_CHART_H_MM + 10;

    const gastosCat = aggregateByExpenseCategoryName(expenses, 1);
    const ingresosCat = aggregateByExpenseCategoryName(expenses, 2);

    y = await this.appendCategorySection(
      doc,
      margin,
      maxW,
      y,
      'Gastos por categoría',
      gastosCat,
      '#dc2626',
    );
    y = await this.appendCategorySection(
      doc,
      margin,
      maxW,
      y,
      'Ingresos por categoría',
      ingresosCat,
      '#16a34a',
    );

    const safeName = `informe-financiero-${now.toISOString().slice(0, 10)}.pdf`;
    doc.save(safeName);
  }

  private async appendCategorySection(
    doc: jsPDF,
    margin: number,
    maxW: number,
    y: number,
    sectionTitle: string,
    rows: { name: string; total: number }[],
    barColor: string,
  ): Promise<number> {
    y = this.ensureSpace(doc, y, 50, margin);
    y = this.sectionTitle(doc, sectionTitle, margin, y);

    autoTable(doc, {
      startY: y,
      head: [['Categoría', 'Importe']],
      body:
        rows.length > 0
          ? rows.map((r) => [r.name, formatEuro(r.total)])
          : [['Sin datos', '0,00 €']],
      margin: { left: margin, right: margin },
      styles: { fontSize: 10 },
      headStyles: {
        fillColor:
          sectionTitle.includes('Gastos') ? [220, 38, 38] : [22, 163, 74],
      },
    });
    y = this.tableFinalY(doc) + 8;

    const labels = rows.length > 0 ? rows.map((r) => r.name) : ['Sin datos'];
    const values = rows.length > 0 ? rows.map((r) => r.total) : [0];

    const imgBar = await this.chartImages.categoryBarChartToDataUrl(
      labels,
      values,
      sectionTitle,
      barColor,
    );
    const imgPie = await this.chartImages.categoryPieChartToDataUrl(labels, values);

    const catW = maxW * PDF_CATEGORY_CHART_W_FACTOR;
    const catX = margin + (maxW - catW) / 2;
    const chartH = PDF_CATEGORY_CHART_H_MM;

    y = this.ensureSpace(doc, y, chartH + 18, margin);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Gráfico de barras', margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.addImage(imgBar, 'PNG', catX, y, catW, chartH);
    y += chartH + 8;

    y = this.ensureSpace(doc, y, chartH + 18, margin);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Gráfico circular', margin, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.addImage(imgPie, 'PNG', catX, y, catW, chartH);
    y += chartH + 10;

    return y;
  }

  private tableFinalY(doc: jsPDF): number {
    const t = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    return t?.finalY ?? 40;
  }

  private sectionTitle(doc: jsPDF, text: string, margin: number, y: number): number {
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(text, margin, y);
    doc.setFont('helvetica', 'normal');
    return y + 8;
  }

  private ensureSpace(doc: jsPDF, y: number, neededMm: number, margin: number): number {
    const pageH = doc.internal.pageSize.getHeight();
    if (y + neededMm > pageH - margin) {
      doc.addPage();
      return margin + 4;
    }
    return y;
  }

  private formatDateEs(dateStr: string): string {
    const d = parseExpenseDate(dateStr);
    return d ? d.toLocaleDateString('es-ES') : dateStr;
  }

  /**
   * PDF solo con la tabla de todas las transacciones (sin gráficos ni resumen).
   */
  downloadTransactionsListPdf(expenses: Expense[]): Observable<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return throwError(() => new Error('El PDF solo está disponible en el navegador.'));
    }
    return from(this.buildTransactionsListPdf(expenses));
  }

  private async buildTransactionsListPdf(expenses: Expense[]): Promise<void> {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const margin = 14;
    const now = new Date();

    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Listado de transacciones', margin, 18);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(90);
    doc.text(`Generado: ${now.toLocaleString('es-ES')}`, margin, 26);
    doc.setTextColor(0);

    const sorted = [...expenses].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const body: string[][] = sorted.map((e) => {
      const d = parseExpenseDate(e.date);
      const fecha = d ? d.toLocaleDateString('es-ES') : (e.date ?? '—');
      const tipo = e.category?.name ?? '—';
      const sub = e.expenseCategory?.name?.trim() || '—';
      const desc = (e.description && e.description.trim()) || '—';
      const imp = formatEuro(Math.abs(typeof e.amount === 'number' ? e.amount : 0));
      return [fecha, tipo, sub, desc, imp];
    });

    autoTable(doc, {
      startY: 32,
      head: [['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Importe']],
      body: body.length > 0 ? body : [['—', '—', '—', 'No hay transacciones', '—']],
      margin: { left: margin, right: margin },
      styles: { fontSize: 8, cellPadding: 1.5, overflow: 'linebreak' },
      headStyles: { fillColor: [55, 65, 81], fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 20 },
        2: { cellWidth: 28 },
        3: { cellWidth: 62 },
        4: { cellWidth: 24, halign: 'right' },
      },
    });

    doc.save(`mis-transacciones-${now.toISOString().slice(0, 10)}.pdf`);
  }
}
