/**
 * Format a date string or Date object to display format
 */
export function formatDate(date: string | Date): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format a date to ISO string for API requests
 */
export function formatDateForAPI(date: Date): string {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD format
}

/**
 * Format currency amount
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/**
 * Parse a currency string to number
 */
export function parseCurrency(value: string): number {
  // Remove currency symbols and parse
  const numericValue = value.replace(/[^0-9.-]+/g, '');
  return parseFloat(numericValue) || 0;
}

/**
 * Validate expense form data
 */
export function validateExpenseForm(data: {
  amount: string;
  description: string;
}): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Validate amount
  const amount = parseCurrency(data.amount);
  if (isNaN(amount) || amount <= 0) {
    errors.push('Amount must be a positive number');
  }

  // Validate description
  if (!data.description.trim()) {
    errors.push('Description is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Get current date in YYYY-MM-DD format
 */
export function getCurrentDate(): string {
  return formatDateForAPI(new Date());
}

/**
 * Check if a date string is valid
 */
export function isValidDate(dateString: string): boolean {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}
