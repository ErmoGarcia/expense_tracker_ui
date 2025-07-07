import { ExpenseView, ExpenseCreateRequest, ExpenseUpdateRequest, ExpenseFilters, Category, CreateChatResponse, SendMessageResponse, ExpenseDraftApprovalResponse, ExpenseDraftRejectionResponse, ExpenseDraftModificationResponse, ExpenseDraftData, Chat, ChatMessage } from '@/types/api';

// Base API configuration - configurable via environment variable
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://192.168.0.33:8000';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  console.log(`API Request: ${API_BASE_URL}`, options);
  
  const config: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  try {
    const response = await fetch(url, config);
    
    if (!response.ok) {
      throw new ApiError(response.status, `HTTP error! status: ${response.status}`);
    }
    
    // Check if response has content before trying to parse JSON
    const contentType = response.headers.get('content-type');
    const contentLength = response.headers.get('content-length');
    
    // If no content or content-length is 0, return undefined
    if (contentLength === '0' || !contentType?.includes('application/json')) {
      return undefined as T;
    }
    
    // Try to get text first to check if it's empty
    const text = await response.text();
    if (!text) {
      return undefined as T;
    }
    
    // Parse the JSON
    const data = JSON.parse(text);
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON response: ${error.message}`);
    }
    throw new Error(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Expense API functions
export const expenseAPI = {
  // Get all expenses with optional filters
  async getExpenses(filters?: ExpenseFilters): Promise<ExpenseView[]> {
    const queryParams = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          queryParams.append(key, String(value));
        }
      });
    }
    
    const queryString = queryParams.toString();
    const endpoint = `/expenses/${queryString ? `?${queryString}` : ''}`;
    
    return apiRequest<ExpenseView[]>(endpoint);
  },

  // Get single expense by ID
  async getExpense(expenseId: string): Promise<ExpenseView> {
    return apiRequest<ExpenseView>(`/expenses/${expenseId}`);
  },

  // Create new expense
  async createExpense(expense: ExpenseCreateRequest): Promise<ExpenseView> {
    return apiRequest<ExpenseView>('/expenses/', {
      method: 'POST',
      body: JSON.stringify(expense),
    });
  },

  // Update existing expense (full update)
  async updateExpense(expenseId: string, expense: ExpenseUpdateRequest): Promise<ExpenseView> {
    return apiRequest<ExpenseView>(`/expenses/${expenseId}`, {
      method: 'PUT',
      body: JSON.stringify(expense),
    });
  },

  // Partially update expense
  async patchExpense(expenseId: string, updates: Partial<ExpenseUpdateRequest>): Promise<ExpenseView> {
    const queryParams = new URLSearchParams();
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, String(value));
      }
    });

    return apiRequest<ExpenseView>(`/expenses/${expenseId}?${queryParams.toString()}`, {
      method: 'PATCH',
    });
  },

  // Delete expense
  async deleteExpense(expenseId: string): Promise<void> {
    return apiRequest<void>(`/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },
};

// Category API functions
export const categoryAPI = {
  // Get all categories
  async getCategories(userId?: string): Promise<Category[]> {
    const queryString = userId ? `?user_id=${userId}` : '';
    return apiRequest<Category[]>(`/categories/${queryString}`);
  },

  // Get single category by ID
  async getCategory(categoryId: string): Promise<Category> {
    return apiRequest<Category>(`/categories/${categoryId}`);
  },

  // Get category by name
  async getCategoryByName(name: string): Promise<Category> {
    return apiRequest<Category>(`/categories/by-name/${name}`);
  },
};

// Chat API functions
export const chatAPI = {
  // Get all chats for a user
  async getAllChats(userId?: string): Promise<Chat[]> {
    const queryParams = new URLSearchParams();
    if (userId) {
      queryParams.append('user_id', userId);
    }

    return apiRequest<Chat[]>(`/assistant/chats?${queryParams.toString()}`);
  },

  // Get latest chat for a user
  async getLatestChat(userId?: string): Promise<Chat> {
    const queryParams = new URLSearchParams();
    if (userId) {
      queryParams.append('user_id', userId);
    }

    return apiRequest<Chat>(`/assistant/chats/latest?${queryParams.toString()}`);
  },

  // Create a new chat
  async createChat(userId?: string): Promise<CreateChatResponse> {
    const requestBody = userId ? { user_id: userId } : {};
    return apiRequest<CreateChatResponse>('/assistant/chats', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });
  },

  // Get chat messages
  async getChatMessages(chatId: string): Promise<ChatMessage[]> {
    return apiRequest<ChatMessage[]>(`/assistant/chats/${chatId}/messages`);
  },

  // Send message to chat and get complete response
  async sendMessage(chatId: string, userInput: string, userId?: string): Promise<SendMessageResponse> {
    // Build URL with query parameters
    const queryParams = new URLSearchParams();
    queryParams.append('user_input', userInput);
    if (userId) {
      queryParams.append('user_id', userId);
    }

    return apiRequest<SendMessageResponse>(`/assistant/chats/${chatId}/messages?${queryParams.toString()}`, {
      method: 'POST',
    });
  },
};

// Expense Drafts API functions
export const expenseDraftsAPI = {
  // Approve an expense draft
  async approveDraft(draftId: string, userId?: string): Promise<ExpenseDraftApprovalResponse> {
    // The approval endpoint doesn't expect any body or query parameters
    return apiRequest<ExpenseDraftApprovalResponse>(`/expense-drafts/${draftId}/approval`, {
      method: 'POST',
    });
  },

  // Reject an expense draft
  async rejectDraft(draftId: string, reason: string, userId?: string): Promise<ExpenseDraftRejectionResponse> {
    // The backend expects form data, not query parameters
    const queryParams = new URLSearchParams();
    queryParams.append('reason', reason);
    if (userId) {
      queryParams.append('user_id', userId);
    }

    const queryString = queryParams.toString();
    return apiRequest<ExpenseDraftRejectionResponse>(`/expense-drafts/${draftId}/rejection?${queryString}`, {
      method: 'POST',
    });
  },

  // Modify an expense draft
  async modifyDraft(draftId: string, updatedData: ExpenseDraftData): Promise<ExpenseDraftModificationResponse> {
    return apiRequest<ExpenseDraftModificationResponse>(`/expense-drafts/${draftId}`, {
      method: 'PUT',
      body: JSON.stringify({
        amount: updatedData.amount,
        description: updatedData.description,
        category_id: updatedData.category_id,
        date: updatedData.date,
        confidence_score: updatedData.confidence || 0.0,
      }),
    });
  },
};

export { ApiError };
