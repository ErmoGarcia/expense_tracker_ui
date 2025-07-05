import React, { useState, useEffect, useCallback, useLayoutEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ThemedView } from '@/components/ThemedView';
import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { expenseAPI, categoryAPI } from '@/services/api';
import { ExpenseView, Category, ExpenseFilters } from '@/types/api';
import { formatDate, formatCurrency } from '@/utils/format';
import { useFocusEffect } from '@react-navigation/native';

export default function ExpensesTab() {
  const router = useRouter();
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [expenses, setExpenses] = useState<ExpenseView[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  
  // Filter states
  const [filters, setFilters] = useState<ExpenseFilters>({});
  const [tempFilters, setTempFilters] = useState<ExpenseFilters>({});
  
  // Date picker states
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();

  // Setup header buttons
  useEffect(() => {
    const totalAmount = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    
    navigation.setOptions({
      headerTitle: () => (
      <View>
        <ThemedText type="title" style={{ fontSize: 24, fontWeight: '600' }}>
        Expenses
        </ThemedText>
        <ThemedText style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>
        Total: {formatCurrency(totalAmount)}
        </ThemedText>
      </View>
      ),
      headerRight: () => (
      <View style={{ flexDirection: 'row', gap: 12, marginRight: 8 }}>
        <TouchableOpacity
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: showFilters ? colors.tint : 'transparent',
        }}
        onPress={() => setShowFilters(!showFilters)}
        >
        <Ionicons 
          name="filter" 
          size={20} 
          color={showFilters ? colors.background : colors.tint} 
        />
        </TouchableOpacity>
        <TouchableOpacity
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: colors.tint,
          }}
          onPress={() => router.push('/expenses/create')}
        >
          <Ionicons name="add" size={20} color={colors.background} />
        </TouchableOpacity>
      </View>
      ),
    });
  }, [navigation, expenses, showFilters, colors, router]);

  const loadData = useCallback(async () => {
    try {
      const [expensesData, categoriesData] = await Promise.all([
        expenseAPI.getExpenses(filters),
        categoryAPI.getCategories(),
      ]);
      setExpenses(expensesData);
      setCategories(categoriesData);
    } catch (error) {
      Alert.alert('Error', 'Failed to load expenses');
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      // Refresh data every time the screen comes into focus
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const applyFilters = () => {
    const newFilters = { ...tempFilters };
    if (startDate) {
      newFilters.start_date = startDate.toISOString().split('T')[0];
    }
    if (endDate) {
      newFilters.end_date = endDate.toISOString().split('T')[0];
    }
    setFilters(newFilters);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setTempFilters({});
    setFilters({});
    setStartDate(undefined);
    setEndDate(undefined);
    setShowFilters(false);
  };

  const deleteExpense = async (expenseId: string) => {
    Alert.alert(
      'Delete Expense',
      'Are you sure you want to delete this expense?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await expenseAPI.deleteExpense(expenseId);
              loadData();
            } catch (error) {
              console.error('Error deleting expense:', error);
              Alert.alert('Error', 'Failed to delete expense');
            }
          },
        },
      ]
    );
  };

  const renderExpenseItem = (expense: ExpenseView) => (
    <TouchableOpacity
      key={expense.id}
      style={[styles.expenseItem, { backgroundColor: colors.background, borderColor: colors.border }]}
      onPress={() => router.push(`/expenses/${expense.id}`)}
    >
      <View style={styles.expenseHeader}>
        <ThemedText type="defaultSemiBold">{expense.description}</ThemedText>
        <ThemedText type="defaultSemiBold" style={[styles.amount, { color: colors.tabIconSelected }]}>
          {formatCurrency(expense.amount)}
        </ThemedText>
      </View>
      
      <View style={styles.expenseDetails}>
        <ThemedText style={styles.detailText}>
          {formatDate(expense.date)}
        </ThemedText>
        {expense.category_name && (
          <View style={[styles.categoryTag, { backgroundColor: colors.tint + '20', borderColor: colors.tint }]}>
            <Ionicons name="pricetag" size={12} color={colors.tint} style={styles.categoryIcon} />
            <ThemedText style={[styles.categoryText, { color: colors.tint }]}>
              {expense.category_name}
            </ThemedText>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => deleteExpense(expense.id)}
      >
        <Ionicons name="trash-outline" size={20} color={colors.destructive} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderFilters = () => (
    <View style={[styles.filtersContainer, { backgroundColor: colors.background }]}>
      <ThemedText type="subtitle" style={styles.filtersTitle}>Filters</ThemedText>
      
      {/* Category Filter */}
      <View style={styles.filterRow}>
        <ThemedText style={styles.filterLabel}>Category:</ThemedText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          <TouchableOpacity
            style={[
              styles.categoryFilterButton,
              !tempFilters.category_id && { backgroundColor: colors.tint },
            ]}
            onPress={() => setTempFilters({ ...tempFilters, category_id: undefined })}
          >
            <ThemedText style={[
              styles.categoryFilterText,
              !tempFilters.category_id ? { color: colors.background } : { color: colors.text }
            ]}>
              All
            </ThemedText>
          </TouchableOpacity>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.category_id}
              style={[
                styles.categoryFilterButton,
                tempFilters.category_id === category.category_id && { backgroundColor: colors.tint },
              ]}
              onPress={() => setTempFilters({ ...tempFilters, category_id: category.category_id })}
            >
              <ThemedText style={[
                styles.categoryFilterText,
                tempFilters.category_id === category.category_id ? { color: colors.background } : { color: colors.text }
              ]}>
                {category.name}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Date Range Filter */}
      <View style={styles.filterRow}>
        <ThemedText style={styles.filterLabel}>Date Range:</ThemedText>
        <View style={styles.dateFilterRow}>
          <View style={styles.dateInputContainer}>
            <ThemedText style={styles.dateLabel}>Since:</ThemedText>
            <TouchableOpacity
              style={[styles.datePickerButton, { borderColor: colors.border, backgroundColor: colors.background }]}
              onPress={() => setShowStartDatePicker(true)}
            >
              <ThemedText style={[styles.datePickerText, { color: startDate ? colors.text : colors.tabIconDefault }]}>
                {startDate ? formatDate(startDate) : 'Select date'}
              </ThemedText>
              <Ionicons name="calendar-outline" size={16} color={colors.tabIconDefault} />
            </TouchableOpacity>
            {startDate && (
              <TouchableOpacity
                style={styles.clearDateButton}
                onPress={() => setStartDate(undefined)}
              >
                <Ionicons name="close-circle" size={16} color={colors.tabIconDefault} />
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.dateInputContainer}>
            <ThemedText style={styles.dateLabel}>Until:</ThemedText>
            <TouchableOpacity
              style={[styles.datePickerButton, { borderColor: colors.border, backgroundColor: colors.background }]}
              onPress={() => setShowEndDatePicker(true)}
            >
              <ThemedText style={[styles.datePickerText, { color: endDate ? colors.text : colors.tabIconDefault }]}>
                {endDate ? formatDate(endDate) : 'Select date'}
              </ThemedText>
              <Ionicons name="calendar-outline" size={16} color={colors.tabIconDefault} />
            </TouchableOpacity>
            {endDate && (
              <TouchableOpacity
                style={styles.clearDateButton}
                onPress={() => setEndDate(undefined)}
              >
                <Ionicons name="close-circle" size={16} color={colors.tabIconDefault} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Date Pickers */}
      {showStartDatePicker && (
        <DateTimePicker
          value={startDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowStartDatePicker(Platform.OS === 'ios');
            if (selectedDate) {
              setStartDate(selectedDate);
            }
          }}
        />
      )}
      {showEndDatePicker && (
        <DateTimePicker
          value={endDate || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowEndDatePicker(Platform.OS === 'ios');
            if (selectedDate) {
              setEndDate(selectedDate);
            }
          }}
        />
      )}

      {/* Amount Range Filter */}
      <View style={styles.filterRow}>
        <ThemedText style={styles.filterLabel}>Amount Range:</ThemedText>
        <View style={styles.amountFilterRow}>
          <TextInput
            style={[styles.amountInput, { borderColor: colors.border, color: colors.text }]}
            placeholder="Min $"
            placeholderTextColor={colors.tabIconDefault}
            value={tempFilters.min_amount?.toString() || ''}
            onChangeText={(text) => setTempFilters({ 
              ...tempFilters, 
              min_amount: text ? parseFloat(text) : undefined 
            })}
            keyboardType="numeric"
          />
          <ThemedText style={styles.toText}>to</ThemedText>
          <TextInput
            style={[styles.amountInput, { borderColor: colors.border, color: colors.text }]}
            placeholder="Max $"
            placeholderTextColor={colors.tabIconDefault}
            value={tempFilters.max_amount?.toString() || ''}
            onChangeText={(text) => setTempFilters({ 
              ...tempFilters, 
              max_amount: text ? parseFloat(text) : undefined 
            })}
            keyboardType="numeric"
          />
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.filterActions}>
        <TouchableOpacity
          style={[styles.filterButton, styles.clearButton, { borderColor: colors.border }]}
          onPress={clearFilters}
        >
          <ThemedText style={[styles.clearButtonText, { color: colors.text }]}>Clear</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, styles.applyButton, { backgroundColor: colors.tint }]}
          onPress={applyFilters}
        >
          <ThemedText style={[styles.applyButtonText, { color: colors.background }]}>Apply</ThemedText>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
          <ThemedText style={styles.loadingText}>Loading expenses...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  const totalAmount = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <ThemedView style={styles.container}>
      {/* Filters */}
      {showFilters && renderFilters()}

      {/* Expenses List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {expenses.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={64} color={colors.tabIconDefault} />
            <ThemedText style={styles.emptyText}>No expenses found</ThemedText>
            <ThemedText style={styles.emptySubtext}>
              {Object.keys(filters).length > 0 
                ? 'Try adjusting your filters or add a new expense'
                : 'Add your first expense to get started'
              }
            </ThemedText>
          </View>
        ) : (
          <View style={styles.expensesList}>
            {expenses.map(renderExpenseItem)}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 8,
  },
  headerLeft: {
    flex: 1,
  },
  totalText: {
    marginTop: 4,
    opacity: 0.7,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  filterToggle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filtersContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  filtersTitle: {
    marginBottom: 16,
  },
  filterRow: {
    marginBottom: 16,
  },
  filterLabel: {
    marginBottom: 8,
    fontWeight: '500',
  },
  categoryScroll: {
    flexGrow: 0,
  },
  categoryFilterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  categoryFilterText: {
    fontSize: 14,
  },
  amountFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  toText: {
    paddingHorizontal: 8,
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateInputContainer: {
    flex: 1,
    position: 'relative',
  },
  dateLabel: {
    fontSize: 12,
    marginBottom: 4,
    opacity: 0.7,
  },
  dateInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  datePickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 44,
  },
  datePickerText: {
    fontSize: 16,
    flex: 1,
  },
  clearDateButton: {
    marginLeft: 8,
    padding: 4,
  },
  filterActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButton: {
    borderWidth: 1,
  },
  clearButtonText: {
    fontWeight: '500',
  },
  applyButton: {
    // backgroundColor set dynamically
  },
  applyButtonText: {
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  expensesList: {
    padding: 16,
  },
  expenseItem: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    position: 'relative',
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingRight: 40, // Add padding to avoid overlap with delete button
  },
  amount: {
    fontSize: 18,
  },
  expenseDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailText: {
    fontSize: 14,
    opacity: 0.7,
  },
  categoryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  categoryIcon: {
    marginRight: 4,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '500',
  },
  deleteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});
