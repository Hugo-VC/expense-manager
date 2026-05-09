import { Expense } from './expense.model';

export interface ExpenseResponse {
  message: string;
  expenses: Expense[];
}
