import { Injectable } from '@angular/core';
import ExcelJS from 'exceljs';
import { Expense } from '../models/expense.model';
import { parseExpenseDate } from '../utils/expense-statistics.utils';

@Injectable({ providedIn: 'root' })
export class TransactionsExcelExportService {
  /** Exporta todas las transacciones a un .xlsx (mismas columnas que el PDF de listado). */
  async exportTransactions(expenses: Expense[]): Promise<void> {
    const sorted = [...expenses].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const rows = sorted.map((e) => {
      const d = parseExpenseDate(e.date);
      const fecha = d ? d.toLocaleDateString('es-ES') : (e.date ?? '');
      return {
        Fecha: fecha,
        Tipo: e.category?.name ?? '',
        Categoría: e.expenseCategory?.name?.trim() ?? '',
        Descripción: e.description ?? '',
        Importe: Math.abs(typeof e.amount === 'number' ? e.amount : 0),
      };
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Transacciones');
    sheet.columns = [
      { header: 'Fecha', key: 'Fecha', width: 15 },
      { header: 'Tipo', key: 'Tipo', width: 15 },
      { header: 'Categoría', key: 'Categoría', width: 24 },
      { header: 'Descripción', key: 'Descripción', width: 40 },
      { header: 'Importe', key: 'Importe', width: 15 },
    ];
    sheet.addRows(rows.length ? rows : [{ Fecha: '', Tipo: '', Categoría: '', Descripción: 'Sin transacciones', Importe: '' }]);
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mis-transacciones-${new Date().toISOString().slice(0, 10)}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
