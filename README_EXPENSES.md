# Expense Tracker UI

This React Native app provides a complete expense management system with the following features:

## Features

### 📋 Expense List Page (`/expenses`)
- View all expenses in an organized list
- Filter expenses by:
  - Category
  - Amount range (min/max)
  - Date range
- Real-time total calculation
- Pull-to-refresh functionality
- Delete expenses with confirmation
- Tap to edit expenses

### ➕ Create Expense Page (`/expenses/create`)
- Add new expenses with form validation
- Required fields: Amount and Description
- Optional fields: Category and Date
- Category selection with visual feedback
- Auto-focus on amount field
- Confirmation before discarding changes

### ✏️ Edit Expense Page (`/expenses/edit/[id]`)
- Update existing expense details
- Pre-populated form with current values
- Visual indication of unsaved changes
- Delete expense functionality
- Change tracking to prevent accidental data loss

## API Integration

The app integrates with your FastAPI backend using the following endpoints:

### Expense Endpoints
- `GET /expenses/` - Get all expenses with optional filters
- `GET /expenses/{id}` - Get single expense
- `POST /expenses/` - Create new expense
- `PUT /expenses/{id}` - Update expense (full update)
- `PATCH /expenses/{id}` - Partial expense update
- `DELETE /expenses/{id}` - Delete expense

### Category Endpoints
- `GET /categories/` - Get all categories
- `GET /categories/{id}` - Get single category
- `GET /categories/by-name/{name}` - Get category by name

## Configuration

### API Base URL
Update the API base URL in `/services/api.ts`:

```typescript
const API_BASE_URL = 'http://localhost:8000'; // Change to your API URL
```

For development with a local API server:
- iOS Simulator: `http://localhost:8000`
- Android Emulator: `http://10.0.2.2:8000`
- Physical device: `http://your-computer-ip:8000`

## Data Types

The app uses TypeScript interfaces that match your API:

- `Expense` - Core expense data
- `ExpenseView` - Enhanced expense with category details
- `Category` - Expense category information
- `ExpenseFilters` - Filter parameters for expense queries

## Navigation

The app uses Expo Router for navigation:
- Tab navigation for main sections
- Stack navigation for expense management
- Modal presentation for create expense form

## Usage

1. **Start the API server**: Ensure your FastAPI backend is running
2. **Start the app**: Run `npm start` or `npx expo start`
3. **Navigate**: Use the "Expenses" tab to access expense management

## Error Handling

The app includes comprehensive error handling:
- Network error messages
- Form validation with detailed feedback
- Loading states for async operations
- Confirmation dialogs for destructive actions

## Styling

The app uses:
- Expo's themed components for consistent styling
- Light/dark mode support
- Responsive design principles
- Platform-specific optimizations

## Development

To extend the functionality:

1. **Add new fields**: Update TypeScript interfaces and form components
2. **New filters**: Extend `ExpenseFilters` and update the filter UI
3. **Additional validation**: Modify `validateExpenseForm` utility
4. **Styling changes**: Update `Colors.ts` and component styles
