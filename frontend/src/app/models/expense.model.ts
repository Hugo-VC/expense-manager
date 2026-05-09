export interface Expense {
  id?: number;
  description: string;
  amount: number;
  date: string;
  category?: {
    id: number;
    name: string;
  };
  user?: any;
  expenseCategory?: {
    id: number;
    name: string;
  } | null;
}
