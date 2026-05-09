import { Injectable } from '@angular/core';
import ExcelJS from 'exceljs';
import { Expense } from '../models/expense.model';
import { ChartImagesService } from './chart-images.service';
import {
  aggregateByExpenseCategoryName,
  aggregateGastosIngresosByDayInMonth,
  aggregateGastosIngresosByMonthInYear,
  computeExpenseStatistics,
  parseExpenseDate,
} from '../utils/expense-statistics.utils';

function formatEuroNum(n: number): number {
  return Math.round(n * 100) / 100;
}

function dataUrlToBase64(dataUrl: string): string {
  const m = /^data:image\/\w+;base64,(.+)$/.exec(dataUrl);
  return m ? m[1] : dataUrl;
}

@Injectable({ providedIn: 'root' })
export class DashboardExcelExportService {
  constructor(private chartImages: ChartImagesService) {}

  /**
   * Hoja **Datos**: todas las tablas apiladas (todo visible en la 1ª pestaña).
   * Hoja **Graficos**: mismas figuras que el informe PDF.
   */
  async exportDashboard(expenses: Expense[]): Promise<void> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const totalIncome = expenses
      .filter((t) => Number(t.category?.id) === 2)
      .reduce((s, t) => s + Math.abs(t.amount ?? 0), 0);
    const totalExpense = expenses
      .filter((t) => Number(t.category?.id) === 1)
      .reduce((s, t) => s + Math.abs(t.amount ?? 0), 0);
    const balance = totalIncome - totalExpense;

    const stats = computeExpenseStatistics(expenses, '', '');

    const yearSeries = aggregateGastosIngresosByMonthInYear(expenses, currentYear);
    const monthSeries = aggregateGastosIngresosByDayInMonth(
      expenses,
      currentYear,
      currentMonth,
    );
    const gastosCat = aggregateByExpenseCategoryName(expenses, 1);
    const ingresosCat = aggregateByExpenseCategoryName(expenses, 2);

    const monthLabel = new Date(currentYear, currentMonth - 1, 1).toLocaleDateString('es-ES', {
      month: 'long',
      year: 'numeric',
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Gestor de gastos personales';

    const datos = workbook.addWorksheet('Datos');
    datos.getCell('A1').value = 'Informe financiero';
    datos.getCell('A1').font = { bold: true, size: 14 };
    datos.getCell('A2').value = `Generado: ${now.toLocaleString('es-ES')}`;

    datos.getCell('A4').value = 'Resumen';
    datos.getCell('A4').font = { bold: true, size: 12 };
    let r = 5;
    datos.getRow(r).values = ['Concepto', 'Importe (€)'];
    datos.getRow(r).font = { bold: true };
    r++;
    datos.getRow(r).values = ['Ingresos', formatEuroNum(totalIncome)];
    r++;
    datos.getRow(r).values = ['Gastos', formatEuroNum(totalExpense)];
    r++;
    datos.getRow(r).values = ['Balance', formatEuroNum(balance)];
    r += 2;

    datos.getCell(r, 1).value = 'Indicadores';
    datos.getCell(r, 1).font = { bold: true, size: 12 };
    r++;
    datos.getRow(r).values = ['Indicador', 'Valor'];
    datos.getRow(r).font = { bold: true };
    r++;
    datos.getRow(r).values = [
      'Gasto medio diario',
      stats.avgDailyExpense != null ? formatEuroNum(stats.avgDailyExpense) : '—',
    ];
    r++;
    datos.getRow(r).values = [
      'Gasto medio mensual',
      stats.avgMonthlyExpense != null ? formatEuroNum(stats.avgMonthlyExpense) : '—',
    ];
    r++;
    datos.getRow(r).values = [
      'Mes con más gasto',
      stats.monthMaxGasto
        ? `${formatEuroNum(stats.monthMaxGasto.total)} (${stats.monthMaxGasto.label})`
        : '—',
    ];
    r++;
    datos.getRow(r).values = [
      'Mes con más ingresos',
      stats.monthMaxIngreso
        ? `${formatEuroNum(stats.monthMaxIngreso.total)} (${stats.monthMaxIngreso.label})`
        : '—',
    ];
    r++;
    datos.getRow(r).values = [
      'Mayor gasto individual',
      stats.largestGasto
        ? `${formatEuroNum(stats.largestGasto.amount)} — ${stats.largestGasto.description} (${this.fmtDate(stats.largestGasto.date)})`
        : '—',
    ];
    r += 2;

    datos.getCell(r, 1).value = `Evolución por mes (${currentYear})`;
    datos.getCell(r, 1).font = { bold: true, size: 12 };
    r++;
    datos.getRow(r).values = ['Mes', 'Gastos (€)', 'Ingresos (€)'];
    datos.getRow(r).font = { bold: true };
    r++;
    yearSeries.labels.forEach((label, i) => {
      datos.getRow(r).values = [
        label,
        formatEuroNum(yearSeries.gastos[i] ?? 0),
        formatEuroNum(yearSeries.ingresos[i] ?? 0),
      ];
      r++;
    });
    r += 2;

    datos.getCell(r, 1).value = `Evolución por día (${monthLabel})`;
    datos.getCell(r, 1).font = { bold: true, size: 12 };
    r++;
    datos.getRow(r).values = ['Día', 'Gastos (€)', 'Ingresos (€)'];
    datos.getRow(r).font = { bold: true };
    r++;
    monthSeries.labels.forEach((dia, i) => {
      datos.getRow(r).values = [
        Number(dia),
        formatEuroNum(monthSeries.gastos[i] ?? 0),
        formatEuroNum(monthSeries.ingresos[i] ?? 0),
      ];
      r++;
    });
    r += 2;

    datos.getCell(r, 1).value = 'Gastos por categoría';
    datos.getCell(r, 1).font = { bold: true, size: 12 };
    r++;
    datos.getRow(r).values = ['Categoría', 'Importe (€)'];
    datos.getRow(r).font = { bold: true };
    r++;
    if (gastosCat.length) {
      gastosCat.forEach((x) => {
        datos.getRow(r).values = [x.name, formatEuroNum(x.total)];
        r++;
      });
    } else {
      datos.getRow(r).values = ['Sin datos', 0];
      r++;
    }
    r += 2;

    datos.getCell(r, 1).value = 'Ingresos por categoría';
    datos.getCell(r, 1).font = { bold: true, size: 12 };
    r++;
    datos.getRow(r).values = ['Categoría', 'Importe (€)'];
    datos.getRow(r).font = { bold: true };
    r++;
    if (ingresosCat.length) {
      ingresosCat.forEach((x) => {
        datos.getRow(r).values = [x.name, formatEuroNum(x.total)];
        r++;
      });
    } else {
      datos.getRow(r).values = ['Sin datos', 0];
      r++;
    }

    datos.getColumn(1).width = 40;
    datos.getColumn(2).width = 20;
    datos.getColumn(3).width = 16;

    const [imgYear, imgMonth, gBar, gPie, iBar, iPie] = await Promise.all([
      this.chartImages.lineChartToDataUrl(
        yearSeries.labels,
        yearSeries.gastos,
        yearSeries.ingresos,
      ),
      this.chartImages.lineChartToDataUrl(
        monthSeries.labels,
        monthSeries.gastos,
        monthSeries.ingresos,
      ),
      this.chartImages.categoryBarChartToDataUrl(
        gastosCat.length ? gastosCat.map((x) => x.name) : ['Sin datos'],
        gastosCat.length ? gastosCat.map((x) => x.total) : [0],
        'Gastos por categoría',
        '#dc2626',
      ),
      this.chartImages.categoryPieChartToDataUrl(
        gastosCat.length ? gastosCat.map((x) => x.name) : ['Sin datos'],
        gastosCat.length ? gastosCat.map((x) => x.total) : [0],
      ),
      this.chartImages.categoryBarChartToDataUrl(
        ingresosCat.length ? ingresosCat.map((x) => x.name) : ['Sin datos'],
        ingresosCat.length ? ingresosCat.map((x) => x.total) : [0],
        'Ingresos por categoría',
        '#16a34a',
      ),
      this.chartImages.categoryPieChartToDataUrl(
        ingresosCat.length ? ingresosCat.map((x) => x.name) : ['Sin datos'],
        ingresosCat.length ? ingresosCat.map((x) => x.total) : [0],
      ),
    ]);

    const graf = workbook.addWorksheet('Graficos');
    graf.getCell('A1').value = 'Gráficos (mismo contenido visual que el PDF)';
    graf.getCell('A1').font = { bold: true, size: 12 };

    let imgRow = 2;
    const addChart = (title: string, dataUrl: string, height: number) => {
      graf.getCell(imgRow, 1).value = title;
      graf.getCell(imgRow, 1).font = { bold: true };
      imgRow++;
      const imageId = workbook.addImage({
        base64: dataUrlToBase64(dataUrl),
        extension: 'png',
      });
      graf.addImage(imageId, {
        tl: { col: 0, row: imgRow },
        ext: { width: 720, height: height },
      });
      imgRow += Math.max(20, Math.ceil(height / 16));
    };

    addChart(`Líneas: año ${currentYear} (por mes)`, imgYear, 300);
    addChart(`Líneas: ${monthLabel} (por día)`, imgMonth, 300);
    addChart('Barras: gastos por categoría', gBar, 280);
    addChart('Circular: gastos por categoría', gPie, 280);
    addChart('Barras: ingresos por categoría', iBar, 280);
    addChart('Circular: ingresos por categoría', iPie, 280);

    graf.getColumn(1).width = 92;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `informe-dashboard-${now.toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private fmtDate(dateStr: string): string {
    const d = parseExpenseDate(dateStr);
    return d ? d.toLocaleDateString('es-ES') : dateStr;
  }
}
