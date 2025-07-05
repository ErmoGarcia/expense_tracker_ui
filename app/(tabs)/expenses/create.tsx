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
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter, useNavigation, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/components/ThemedView';
import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { expenseAPI, categoryAPI, expenseDraftsAPI } from '@/services/api';
import { Category, ExpenseCreateRequest } from '@/types/api';
import { validateExpenseForm, formatDateForAPI, formatDate } from '@/utils/format';

export default function CreateExpenseScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Check if this is a draft modification
  const isDraftModification = params.isDraftModification === 'true';
  const draftId = params.draftId as string;
  
  // Form fields - initialize with params if available
  const [amount, setAmount] = useState(params.amount as string || '');
  const [description, setDescription] = useState(params.description as string || '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(params.category_id as string || null);
  const [date, setDate] = useState(params.date ? new Date(params.date as string) : new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  // Form validation
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <ThemedText style={styles.headerTitle} type="title">
          {isDraftModification ? 'Modify Draft' : 'New Expense'}
        </ThemedText>
      ),
      headerLeft: () => (
        <TouchableOpacity onPress={handleCancel} style={styles.headerButton}>
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
      ),
      headerRight: () => (
        <TouchableOpacity 
          onPress={handleSubmit} 
          style={[styles.headerButton, { opacity: loading ? 0.5 : 1 }]}
          disabled={loading}
        >
          <Ionicons name="checkmark" size={24} color={colors.text} />
        </TouchableOpacity>
      ),
    });
  }, [loading, colors, navigation, amount, description, selectedCategoryId, date]);


  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const categoriesData = await categoryAPI.getCategories();
      setCategories(categoriesData.filter(cat => cat.active));
    } catch (error) {
      console.error('Error loading categories:', error);
      Alert.alert('Error', 'Failed to load categories');
    }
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
    // Validate form
    const validation = validateExpenseForm({ amount, description });
    setErrors(validation.errors);

    if (!validation.isValid) {
      return;
    }

    setLoading(true);

    try {
      if (isDraftModification && draftId) {
        // Modify existing draft
        const draftData = {
          amount: parseFloat(amount),
          description: description.trim(),
          category_id: selectedCategoryId || undefined,
          date: formatDateForAPI(date),
        };

        await expenseDraftsAPI.modifyDraft(draftId, draftData);
        
        Alert.alert(
          'Success',
          'Expense draft updated successfully!',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      } else {
        // Create new expense
        const expenseData: ExpenseCreateRequest = {
          amount: parseFloat(amount),
          description: description.trim(),
          category_id: selectedCategoryId || undefined,
          date: formatDateForAPI(date),
        };

        await expenseAPI.createExpense(expenseData);
        
        Alert.alert(
          'Success',
          'Expense created successfully!',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (error) {
      console.error('Error saving:', error);
      const action = isDraftModification ? 'update draft' : 'create expense';
      Alert.alert('Error', `Failed to ${action}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (amount || description) {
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

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <View style={styles.form}>
            {/* Error Messages */}
            {errors.length > 0 && (
              <View style={[styles.errorContainer, { backgroundColor: colors.destructive + '10' }]}>
                {errors.map((error, index) => (
                  <ThemedText key={index} style={[styles.errorText, { color: colors.destructive }]}>
                    • {error}
                  </ThemedText>
                ))}
              </View>
            )}

            {/* Amount Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Amount *</ThemedText>
              <View style={[styles.amountInputContainer, { borderColor: colors.border }]}>
                <ThemedText style={styles.currencySymbol}>$</ThemedText>
                <TextInput
                  style={[styles.amountInput, { color: colors.text }]}
                  placeholder="0.00"
                  placeholderTextColor={colors.tabIconDefault}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  autoFocus
                />
              </View>
            </View>

            {/* Description Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Description *</ThemedText>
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
            </View>

            {/* Category Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Category</ThemedText>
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
            </View>

            {/* Date Field */}
            <View style={styles.fieldContainer}>
              <ThemedText style={styles.fieldLabel}>Date</ThemedText>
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
            </View>
          </View>
        </ScrollView>

        {/* Bottom Action Button */}
        <View style={[styles.bottomContainer, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.createButton,
              { backgroundColor: colors.tint },
              (loading || !amount || !description) && styles.disabledButton
            ]}
            onPress={handleSubmit}
            disabled={loading || !amount || !description}
          >
            <Ionicons name="add" size={20} color="white" />
            <ThemedText style={[styles.createButtonText, { color: colors.background }]}>
              {loading ? 'Creating...' : 'Create Expense'}
            </ThemedText>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 8,
  },
  headerButton: {
    padding: 8,
    minWidth: 60,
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
  errorContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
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
  bottomContainer: {
    padding: 16,
    borderTopWidth: 1,
  },
  createButton: {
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
  createButtonText: {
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
});
