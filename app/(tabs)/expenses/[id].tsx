import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter, useLocalSearchParams, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/components/ThemedView';
import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { expenseAPI, categoryAPI } from '@/services/api';
import { Category, ExpenseView, ExpenseUpdateRequest } from '@/types/api';
import { validateExpenseForm, formatDateForAPI, formatDate } from '@/utils/format';

export default function ExpenseDetailScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [expense, setExpense] = useState<ExpenseView | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  
  // Form fields
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  // Form validation and state
  const [errors, setErrors] = useState<string[]>([]);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () =>  (
        <View>
          <ThemedText type="title" style={styles.headerTitle}>
            {isEditMode ? 'Edit Expense' : 'Expense Details'}
          </ThemedText>
        </View>
      ),
      headerRight: () => (
        <View>
          {isEditMode ? (
            <View style={styles.editModeActions}>
              <TouchableOpacity onPress={cancelEdit} style={styles.headerButton}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={saveChanges} 
                style={[
                  styles.headerButton, 
                  { opacity: (saving || !hasChanges) ? 0.5 : 1 }
                ]}
                disabled={saving || !hasChanges}
              >
                <Ionicons name="checkmark" size={24} color={colors.tint} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity onPress={enableEditMode} style={styles.headerButton}>
              <Ionicons name="create-outline" size={24} color={colors.tint} />
            </TouchableOpacity>
          )}
        </View>
      ),
      headerLeft: () => (
        <View>
          <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [isEditMode, hasChanges, saving, colors, navigation]);

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  useEffect(() => {
    if (expense) {
      checkForChanges();
    }
  }, [amount, description, selectedCategoryId, date, expense]);

  const loadData = async () => {
    try {
      const [expenseData, categoriesData] = await Promise.all([
        expenseAPI.getExpense(id),
        categoryAPI.getCategories(),
      ]);
      
      setExpense(expenseData);
      setCategories(categoriesData.filter(cat => cat.active));
      
      // Populate form fields
      setAmount(expenseData.amount.toString());
      setDescription(expenseData.description);
      setSelectedCategoryId(expenseData.category_id || null);
      setDate(new Date(expenseData.date.split('T')[0])); // Parse date from string
    } catch (error) {
      console.error('Error loading expense:', error);
      Alert.alert('Error', 'Failed to load expense details', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const checkForChanges = () => {
    if (!expense) return;
    
    const originalDate = expense.date.split('T')[0];
    const currentDateString = formatDateForAPI(date).split('T')[0];
    const hasChanged = 
      amount !== expense.amount.toString() ||
      description !== expense.description ||
      selectedCategoryId !== (expense.category_id || null) ||
      currentDateString !== originalDate;
    
    setHasChanges(hasChanged);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || date;
    setShowDatePicker(Platform.OS === 'ios'); // Keep showing on iOS, hide on Android
    setDate(currentDate);
  };

  const showDatepicker = () => {
    setShowDatePicker(true);
  };

  const handleSubmit = async () => {
    if (!expense) return;

    // Validate form
    const validation = validateExpenseForm({ amount, description });
    setErrors(validation.errors);

    if (!validation.isValid) {
      return;
    }

    setSaving(true);

    try {
      const updateData: ExpenseUpdateRequest = {
        amount: parseFloat(amount),
        description: description.trim(),
        category_id: selectedCategoryId || undefined,
        date: formatDateForAPI(date),
      };

      const updatedExpense = await expenseAPI.updateExpense(expense.id, updateData);
      setExpense(updatedExpense);
      setHasChanges(false);
      
      Alert.alert(
        'Success',
        'Expense updated successfully!',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error updating expense:', error);
      Alert.alert('Error', 'Failed to update expense. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!expense) return;

    Alert.alert(
      'Delete Expense',
      'Are you sure you want to delete this expense? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await expenseAPI.deleteExpense(expense.id);
              Alert.alert(
                'Deleted',
                'Expense deleted successfully',
                [{ text: 'OK', onPress: () => router.back() }]
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to delete expense');
            }
          },
        },
      ]
    );
  };

  const handleCancel = () => {
    if (hasChanges) {
      Alert.alert(
        'Discard Changes',
        'Are you sure you want to discard your changes?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() },
        ]
      );
    } else {
      router.back();
    }
  };

  const enableEditMode = () => {
    setIsEditMode(true);
    setErrors([]);
  };

  const cancelEdit = () => {
    if (hasChanges) {
      Alert.alert(
        'Discard Changes',
        'Are you sure you want to discard your changes?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          { 
            text: 'Discard', 
            style: 'destructive', 
            onPress: () => {
              // Reset form to original values
              if (expense) {
                setAmount(expense.amount.toString());
                setDescription(expense.description);
                setSelectedCategoryId(expense.category_id || null);
                setDate(new Date(expense.date.split('T')[0]));
              }
              setIsEditMode(false);
              setErrors([]);
              setHasChanges(false);
            }
          },
        ]
      );
    } else {
      setIsEditMode(false);
      setErrors([]);
    }
  };

  const saveChanges = async () => {
    await handleSubmit();
    if (!errors.length) {
      setIsEditMode(false);
    }
  };

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
          <ThemedText style={styles.loadingText}>Loading expense...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (!expense) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.destructive} />
          <ThemedText style={styles.errorText}>Expense not found</ThemedText>
          <TouchableOpacity 
            style={[styles.button, { backgroundColor: colors.tint }]}
            onPress={() => router.back()}
          >
            <ThemedText style={[styles.buttonText, { color: colors.background }]}>Go Back</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <View style={styles.form}>
            {/* Error Messages - Only show in edit mode */}
            {isEditMode && errors.length > 0 && (
              <View style={[styles.errorMessageContainer, { backgroundColor: colors.destructive + '10' }]}>
                {errors.map((error, index) => (
                  <ThemedText key={index} style={[styles.errorMessage, { color: colors.destructive }]}>
                    • {error}
                  </ThemedText>
                ))}
              </View>
            )}

            {/* Amount Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Amount</ThemedText>
              {isEditMode ? (
                <View style={[styles.amountInputContainer, { borderColor: colors.border }]}>
                  <ThemedText style={styles.currencySymbol}>$</ThemedText>
                  <TextInput
                    style={[styles.amountInput, { color: colors.text }]}
                    placeholder="0.00"
                    placeholderTextColor={colors.tabIconDefault}
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                  />
                </View>
              ) : (
                <View style={styles.readOnlyField}>
                  <ThemedText style={styles.readOnlyText}>
                    ${parseFloat(amount || '0').toFixed(2)}
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Description Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Description</ThemedText>
              {isEditMode ? (
                <TextInput
                  style={[styles.textInput, { borderColor: colors.border, color: colors.text }]}
                  placeholder="Enter expense description"
                  placeholderTextColor={colors.tabIconDefault}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              ) : (
                <View style={styles.readOnlyField}>
                  <ThemedText style={styles.readOnlyText}>
                    {description || 'No description'}
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Category Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Category</ThemedText>
              {isEditMode ? (
                <View style={styles.categoryContainer}>
                  <TouchableOpacity
                    style={[
                      styles.categoryOption,
                      { borderColor: colors.border },
                      selectedCategoryId === null && styles.selectedCategory,
                      selectedCategoryId === null && { borderColor: colors.tint, backgroundColor: colors.tint + '10' }
                    ]}
                    onPress={() => setSelectedCategoryId(null)}
                  >
                    <ThemedText style={[
                      styles.categoryOptionText,
                      selectedCategoryId === null && { color: colors.tint, fontWeight: '500' }
                    ]}>
                      No Category
                    </ThemedText>
                  </TouchableOpacity>
                  
                  {categories.map((category) => (
                    <TouchableOpacity
                      key={category.category_id}
                      style={[
                        styles.categoryOption,
                        { borderColor: colors.border },
                        selectedCategoryId === category.category_id && styles.selectedCategory,
                        selectedCategoryId === category.category_id && { 
                          borderColor: colors.tint, 
                          backgroundColor: colors.tint + '10' 
                        }
                      ]}
                      onPress={() => setSelectedCategoryId(category.category_id)}
                    >
                      <ThemedText style={[
                        styles.categoryOptionText,
                        selectedCategoryId === category.category_id && { 
                          color: colors.tint, 
                          fontWeight: '500' 
                        }
                      ]}>
                        {category.name}
                      </ThemedText>
                      {category.description && (
                        <ThemedText style={[
                          styles.categoryDescription,
                          selectedCategoryId === category.category_id && { color: colors.tint }
                        ]}>
                          {category.description}
                        </ThemedText>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View style={styles.readOnlyField}>
                  <ThemedText style={styles.readOnlyText}>
                    {selectedCategoryId 
                      ? categories.find(cat => cat.category_id === selectedCategoryId)?.name || 'Unknown Category'
                      : 'No Category'
                    }
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Date Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Date</ThemedText>
              {isEditMode ? (
                <>
                  <TouchableOpacity
                    style={[styles.datePickerButton, { borderColor: colors.border }]}
                    onPress={showDatepicker}
                  >
                    <ThemedText style={[styles.datePickerText, { color: colors.text }]}>
                      {formatDate(date)}
                    </ThemedText>
                    <Ionicons name="calendar-outline" size={20} color={colors.tabIconDefault} />
                  </TouchableOpacity>
                  {showDatePicker && (
                    <DateTimePicker
                      testID="dateTimePicker"
                      value={date}
                      mode="date"
                      is24Hour={true}
                      display="default"
                      onChange={handleDateChange}
                    />
                  )}
                </>
              ) : (
                <View style={styles.readOnlyField}>
                  <ThemedText style={styles.readOnlyText}>
                    {formatDate(date)}
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Delete Button - Only show in edit mode */}
            {isEditMode && (
              <View style={styles.deleteSection}>
                <TouchableOpacity
                  style={[styles.deleteButton, { borderColor: colors.destructive }]}
                  onPress={handleDelete}
                >
                  <Ionicons name="trash-outline" size={20} color={colors.destructive} />
                  <ThemedText style={[styles.deleteButtonText, { color: colors.destructive }]}>
                    Delete Expense
                  </ThemedText>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Bottom Action Button - Only show when editing and has changes */}
        {isEditMode && hasChanges && (
          <View style={[styles.bottomContainer, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.updateButton,
                { backgroundColor: colors.tint },
                saving && styles.disabledButton
              ]}
              onPress={handleSubmit}
              disabled={saving}
            >
              <Ionicons name="checkmark" size={20} color={colors.background} />
              <ThemedText style={[styles.updateButtonText, { color: colors.background }]}>
                {saving ? 'Updating...' : 'Update Expense'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    textAlign: 'center',
    marginVertical: 16,
  },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 8,
  },
  headerButton: {
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '600'
  },
  saveText: {
    fontSize: 16,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  form: {
    padding: 16,
  },
  errorMessageContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  fieldContainer: {
    marginBottom: 24,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  fieldHint: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 4,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '500',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '500',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 44,
  },
  categoryContainer: {
    gap: 8,
  },
  categoryOption: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  selectedCategory: {
    borderWidth: 2,
  },
  categoryOptionText: {
    fontSize: 16,
    fontWeight: '400',
  },
  categoryDescription: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 2,
  },
  deleteSection: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  bottomContainer: {
    padding: 16,
    borderTopWidth: 1,
  },
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  updateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 44,
  },
  datePickerText: {
    fontSize: 16,
  },
  editModeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginRight: 12
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '500',
  },
  readOnlyField: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    minHeight: 44,
    justifyContent: 'center',
  },
  readOnlyText: {
    fontSize: 16,
    lineHeight: 20,
  },
});
