import React, { useState, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { ThemedView } from '@/components/ThemedView';
import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { ChatArtifact, ExpenseDraftData } from '@/types/api';
import { expenseDraftsAPI } from '@/services/api';
import { formatDate, formatCurrency } from '@/utils/format';

export default function ArtifactScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const navigation = useNavigation();
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const [isLoading, setIsLoading] = useState(false);
  
  // Parse artifact data from params
  const artifact: ChatArtifact = JSON.parse(params.artifact as string);
  const expenseData: ExpenseDraftData = artifact.data;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Expense Draft',
      headerShown: true,
      headerStyle: {
        backgroundColor: colors.background,
      },
      headerTitleStyle: {
        color: colors.text,
        fontWeight: '600',
        fontSize: 18,
      },
      headerLeft: () => (
        <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, colors]);

  const handleApprove = async () => {
    setIsLoading(true);
    try {
      await expenseDraftsAPI.approveDraft(artifact.artifact_id);
      
      Alert.alert(
        'Success',
        'Expense draft approved and expense created successfully!',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error approving expense draft:', error);
      Alert.alert('Error', 'Failed to approve expense draft. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = () => {
    Alert.alert(
      'Reject Draft',
      'Why are you rejecting this expense draft?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Wrong Amount', 
          onPress: () => rejectDraft('Wrong amount') 
        },
        { 
          text: 'Wrong Category', 
          onPress: () => rejectDraft('Wrong category') 
        },
        { 
          text: 'Not an Expense', 
          onPress: () => rejectDraft('Not an expense') 
        },
        { 
          text: 'Other', 
          onPress: () => rejectDraft('Other reason') 
        },
      ]
    );
  };

  const rejectDraft = async (reason: string) => {
    setIsLoading(true);
    try {
      await expenseDraftsAPI.rejectDraft(artifact.artifact_id, reason);
      
      Alert.alert(
        'Draft Rejected',
        'The expense draft has been rejected.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error rejecting expense draft:', error);
      Alert.alert('Error', 'Failed to reject expense draft. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleModify = () => {
    // Navigate to expense creation with pre-filled data
    // TODO: In the future, we could implement inline editing and use expenseDraftsAPI.modifyDraft
    router.push({
      pathname: '/expenses/create',
      params: {
        amount: expenseData.amount.toString(),
        description: expenseData.description,
        category_id: expenseData.category_id || '',
        date: expenseData.date,
        isDraftModification: 'true',
        draftId: artifact.artifact_id,
      }
    });
  };

  return (
    <ThemedView style={styles.container}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Header */}
          <View style={[styles.headerContainer, { backgroundColor: colors.card }]}>
            <View style={styles.headerIcon}>
              <Ionicons name="document-text" size={24} color={colors.tint} />
            </View>
            <View style={styles.headerText}>
              <ThemedText style={styles.headerTitle}>Expense Draft</ThemedText>
              <ThemedText style={styles.headerSubtitle}>
                Review and take action
              </ThemedText>
            </View>
            {expenseData.confidence && (
              <View style={[styles.confidenceBadge, { backgroundColor: colors.tint + '20' }]}>
                <ThemedText style={[styles.confidenceText, { color: colors.tint }]}>
                  {Math.round(expenseData.confidence * 100)}%
                </ThemedText>
              </View>
            )}
          </View>

          {/* Expense Details */}
          <View style={[styles.detailsContainer, { backgroundColor: colors.card }]}>
            <ThemedText style={styles.sectionTitle}>Expense Details</ThemedText>
            
            <View style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Amount</ThemedText>
              <ThemedText style={[styles.detailValue, styles.amountValue, { color: colors.tint }]}>
                {formatCurrency(expenseData.amount)}
              </ThemedText>
            </View>
            
            <View style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Description</ThemedText>
              <ThemedText style={styles.detailValue}>
                {expenseData.description}
              </ThemedText>
            </View>
            
            <View style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Category</ThemedText>
              <ThemedText style={styles.detailValue}>
                {expenseData.category_name || 'No Category'}
              </ThemedText>
            </View>
            
            <View style={styles.detailRow}>
              <ThemedText style={styles.detailLabel}>Date</ThemedText>
              <ThemedText style={styles.detailValue}>
                {formatDate(new Date(expenseData.date))}
              </ThemedText>
            </View>
          </View>

          {/* AI Suggestion */}
          <View style={[styles.suggestionContainer, { backgroundColor: colors.card }]}>
            <ThemedText style={styles.sectionTitle}>AI Analysis</ThemedText>
            <ThemedText style={styles.suggestionText}>
              {artifact.content}
            </ThemedText>
          </View>
        </View>
      </ScrollView>

      {/* Action Buttons */}
      <View style={[styles.actionContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.actionButton, styles.rejectButton, { borderColor: colors.destructive }]}
          onPress={handleReject}
          disabled={isLoading}
        >
          <Ionicons name="close" size={20} color={colors.destructive} />
          <Text style={[styles.actionButtonText, { color: colors.destructive }]}>
            Reject
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.modifyButton, { borderColor: colors.tabIconDefault }]}
          onPress={handleModify}
          disabled={isLoading}
        >
          <Ionicons name="create-outline" size={20} color={colors.tabIconDefault} />
          <Text style={[styles.actionButtonText, { color: colors.tabIconDefault }]}>
            Modify
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.actionButton, 
            styles.approveButton, 
            { backgroundColor: colors.tint },
            isLoading && styles.disabledButton
          ]}
          onPress={handleApprove}
          disabled={isLoading}
        >
          <Ionicons name="checkmark" size={20} color={colors.background} />
          <Text style={[styles.actionButtonText, { color: colors.background }]}>
            {isLoading ? 'Creating...' : 'Approve'}
          </Text>
        </TouchableOpacity>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerButton: {
    padding: 8,
    marginLeft: 8,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 2,
  },
  confidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailsContainer: {
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 14,
    opacity: 0.7,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  amountValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  suggestionContainer: {
    padding: 16,
    borderRadius: 12,
  },
  suggestionText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  actionContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  rejectButton: {
    borderWidth: 1,
  },
  modifyButton: {
    borderWidth: 1,
  },
  approveButton: {
    // backgroundColor is set dynamically
  },
  disabledButton: {
    opacity: 0.5,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
