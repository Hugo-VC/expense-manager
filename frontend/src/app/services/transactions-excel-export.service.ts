import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { Expense } from '../models/expense.model';
import { parseExpenseDate } from '../utils/expense-statistics.utils';

@Injectable({ providedIn: 'root' })
export class TransactionsExcelExportService {
  /** Exporta todas las transacciones a un .xlsx (mismas columnas que el PDF de listado). */
  exportTransactions(expenses: Expense[]): void {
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

    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Fecha: '', Tipo: '', Categoría: '', Descripción: 'Sin transacciones', Importe: '' }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Transacciones');

    const name = `mis-transacciones-${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, name);
  }
}
