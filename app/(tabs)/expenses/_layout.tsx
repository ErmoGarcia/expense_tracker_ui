import React from 'react';
import { Stack } from 'expo-router';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Colors } from '@/constants/Colors';

export default function ExpenseLayout() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontWeight: '600',
          fontSize: 18,
        },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Expenses',
          // Header buttons will be set dynamically in the component
        }}
      />
      <Stack.Screen
        name="[id]"
        options={{
          title: 'Expense Details',
          headerBackTitle: 'Back',
          // Header buttons will be set dynamically based on edit mode
        }}
      />
      <Stack.Screen
        name="create"
        options={{
          title: 'New Expense',
          presentation: 'modal',
          headerBackVisible: false,
          // Header buttons will be set dynamically in the component
        }}
      />
    </Stack>
  );
}