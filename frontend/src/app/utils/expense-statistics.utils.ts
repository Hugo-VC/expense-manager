import { Expense } from '../models/expense.model';

const TIPO_GASTO = 1;
const TIPO_INGRESO = 2;

function isGasto(e: Expense): boolean {
  return Number(e.category?.id) === TIPO_GASTO;
}

function isIngreso(e: Expense): boolean {
  return Number(e.category?.id) === TIPO_INGRESO;
}

function amountAbs(e: Expense): number {
  return typeof e.amount === 'number' ? Math.abs(e.amount) : 0;
}

/** Parsea fecha YYYY-MM-DD o ISO sin depender de zona para el día civil */
export function parseExpenseDate(d: string | undefined): Date | null {
  if (!d) return null;
  const dayPart = d.split('T')[0];
  const parts = dayPart.split('-').map(Number);
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [y, m, day] = parts;
  return new Date(y, m - 1, day);
}

function daysInclusive(a: Date, b: Date): number {
  const t0 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const t1 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.floor((t1 - t0) / 86400000) + 1;
}

function monthsInclusive(a: Date, b: Date): number {
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + 1;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabelFromKey(key: string): string {
  const [ys, ms] = key.split('-');
  const y = Number(ys);
  const m = Number(ms);
  if (Number.isNaN(y) || Number.isNaN(m)) return key;
  const raw = new Date(y, m - 1, 1).toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export interface ExpenseStatistics {
  avgDailyExpense: number | null;
  avgMonthlyExpense: number | null;
  monthMaxGasto: { label: string; total: number } | null;
  monthMaxIngreso: { label: string; total: number } | null;
  largestGasto: { amount: number; description: string; date: string } | null;
  periodGastoTotal: number;
}

/**
 * Promedios globales: total de gastos / días o meses entre la primera y última fecha de gasto (inclusive).
 * Periodo: suma de gastos con fecha en [periodFrom, periodTo] (strings YYYY-MM-DD).
 */
export function computeExpenseStatistics(
  expenses: Expense[],
  periodFrom: string,
  periodTo: string,
): ExpenseStatistics {
  const gastos = expenses.filter(isGasto);
  const ingresos = expenses.filter(isIngreso);

  let avgDailyExpense: number | null = null;
  let avgMonthlyExpense: number | null = null;

  if (gastos.length > 0) {
    const dates = gastos
      .map((g) => parseExpenseDate(g.date))
      .filter((d): d is Date => d != null);
    if (dates.length > 0) {
      const minT = Math.min(...dates.map((d) => d.getTime()));
      const maxT = Math.max(...dates.map((d) => d.getTime()));
      const min = new Date(minT);
      const max = new Date(maxT);
      const total = gastos.reduce((s, g) => s + amountAbs(g), 0);
      const days = daysInclusive(min, max);
      const months = monthsInclusive(min, max);
      if (days > 0) avgDailyExpense = total / days;
      if (months > 0) avgMonthlyExpense = total / months;
    }
  }

  const byMonthGasto = new Map<string, number>();
  for (const g of gastos) {
    const d = parseExpenseDate(g.date);
    if (!d) continue;
    const k = monthKey(d);
    byMonthGasto.set(k, (byMonthGasto.get(k) || 0) + amountAbs(g));
  }
  let monthMaxGasto: { label: string; total: number } | null = null;
  for (const [k, total] of byMonthGasto) {
    if (!monthMaxGasto || total > monthMaxGasto.total) {
      monthMaxGasto = { label: monthLabelFromKey(k), total };
    }
  }

  const byMonthIngreso = new Map<string, number>();
  for (const g of ingresos) {
    const d = parseExpenseDate(g.date);
    if (!d) continue;
    const k = monthKey(d);
    byMonthIngreso.set(k, (byMonthIngreso.get(k) || 0) + amountAbs(g));
  }
  let monthMaxIngreso: { label: string; total: number } | null = null;
  for (const [k, total] of byMonthIngreso) {
    if (!monthMaxIngreso || total > monthMaxIngreso.total) {
      monthMaxIngreso = { label: monthLabelFromKey(k), total };
    }
  }

  let largestGasto: { amount: number; description: string; date: string } | null = null;
  for (const g of gastos) {
    const a = amountAbs(g);
    if (!largestGasto || a > largestGasto.amount) {
      largestGasto = {
        amount: a,
        description: (g.description && g.description.trim()) || '—',
        date: g.date,
      };
    }
  }

  let periodGastoTotal = 0;
  const from = parseExpenseDate(periodFrom);
  const to = parseExpenseDate(periodTo);
  if (from && to && from.getTime() <= to.getTime()) {
    for (const g of gastos) {
      const d = parseExpenseDate(g.date);
      if (!d) continue;
      if (d.getTime() >= from.getTime() && d.getTime() <= to.getTime()) {
        periodGastoTotal += amountAbs(g);
      }
    }
  }

  return {
    avgDailyExpense,
    avgMonthlyExpense,
    monthMaxGasto,
    monthMaxIngreso,
    largestGasto,
    periodGastoTotal,
  };
}

/** Rango por defecto: desde el día 1 del mes actual hasta hoy (local). */
export function defaultPeriodRange(): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const from = `${y}-${String(m).padStart(2, '0')}-01`;
  const to = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { from, to };
}

const SHORT_MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export interface LineSeriesData {
  labels: string[];
  gastos: number[];
  ingresos: number[];
}

/** Suma de gastos e ingresos por cada mes del año indicado (12 puntos). */
export function aggregateGastosIngresosByMonthInYear(
  expenses: Expense[],
  year: number,
): LineSeriesData {
  const gastos = new Array(12).fill(0);
  const ingresos = new Array(12).fill(0);
  for (const e of expenses) {
    const d = parseExpenseDate(e.date);
    if (!d || d.getFullYear() !== year) continue;
    const idx = d.getMonth();
    const amt = amountAbs(e);
    const id = Number(e.category?.id);
    if (id === TIPO_GASTO) gastos[idx] += amt;
    else if (id === TIPO_INGRESO) ingresos[idx] += amt;
  }
  return {
    labels: [...SHORT_MONTH_LABELS],
    gastos: gastos.map((n) => Number(n.toFixed(2))),
    ingresos: ingresos.map((n) => Number(n.toFixed(2))),
  };
}

/** Suma de gastos e ingresos por cada día del mes indicado (month 1–12). */
export function aggregateGastosIngresosByDayInMonth(
  expenses: Expense[],
  year: number,
  month: number,
): LineSeriesData {
  const daysInMonth = new Date(year, month, 0).getDate();
  const gastos = new Array(daysInMonth).fill(0);
  const ingresos = new Array(daysInMonth).fill(0);
  for (const e of expenses) {
    const d = parseExpenseDate(e.date);
    if (!d || d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
    const idx = d.getDate() - 1;
    const amt = amountAbs(e);
    const id = Number(e.category?.id);
    if (id === TIPO_GASTO) gastos[idx] += amt;
    else if (id === TIPO_INGRESO) ingresos[idx] += amt;
  }
  const labels = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));
  return {
    labels,
    gastos: gastos.map((n) => Number(n.toFixed(2))),
    ingresos: ingresos.map((n) => Number(n.toFixed(2))),
  };
}

/** Valor inicial para input type="month" (yyyy-MM). */
export function currentYearMonthString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Totales por nombre de categoría de gasto (subcategoría); sin categoría → "Otros". */
export function aggregateByExpenseCategoryName(
  expenses: Expense[],
  tipoId: 1 | 2,
): { name: string; total: number }[] {
  const map = new Map<string, number>();
  for (const e of expenses) {
    if (Number(e.category?.id) !== tipoId) continue;
    const name = e.expenseCategory?.name?.trim() || 'Otros';
    map.set(name, (map.get(name) || 0) + amountAbs(e));
  }
  return Array.from(map.entries())
    .map(([name, total]) => ({ name, total: Number(total.toFixed(2)) }))
    .sort((a, b) => b.total - a.total);
}
