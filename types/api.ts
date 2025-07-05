export interface Expense {
  id: string;
  amount: number;
  description: string;
  category_id?: string;
  user_id?: string;
  date: string;
}

export interface ExpenseView {
  id: string;
  amount: number;
  description: string;
  category_id?: string;
  category_name?: string;
  category_description?: string;
  user_id?: string;
  date: string;
}

export interface Category {
  category_id: string;
  name: string;
  description?: string;
  is_default: boolean;
  user_id?: string;
  active: boolean;
}

export interface ExpenseCreateRequest {
  amount: number;
  description: string;
  category_id?: string;
  date?: string;
  user_id?: string;
}

export interface ExpenseUpdateRequest {
  amount: number;
  description: string;
  category_id?: string;
  date?: string;
}

export interface ExpenseFilters {
  category_id?: string;
  start_date?: string;
  end_date?: string;
  min_amount?: number;
  max_amount?: number;
}
