import React, { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Link, useLocalSearchParams, router } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { apiClient, ApiError } from '@/lib/api-client';
import { useTheme, typography, spacing } from '@/lib/theme';
import { Button, Input } from '@/components/ui';

const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Must contain a lowercase letter, an uppercase letter and a number',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordScreen() {
  const theme = useTheme();
  const { token } = useLocalSearchParams<{ token: string }>();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!token) return;
    setServerError('');
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', {
        token,
        newPassword: values.newPassword,
      });
      setIsSuccess(true);
      setTimeout(() => router.replace('/(auth)/login'), 3000);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Network error — please check your connection');
      }
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <View
        style={[
          styles.flex,
          styles.scroll,
          { backgroundColor: theme.colors.background, justifyContent: 'center' },
        ]}
      >
        <View style={styles.header}>
          <Text style={[typography.h1, { color: theme.colors.primary }]}>Invalid Link</Text>
          <Text
            style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
          >
            This password reset link is invalid or has expired.
          </Text>
        </View>
        <Link href="/(auth)/forgot-password" asChild>
          <Button title="Request a New Link" variant="outline" fullWidth />
        </Link>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[typography.h1, { color: theme.colors.primary }]}>Reset Password</Text>
          <Text
            style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
          >
            {isSuccess ? 'Your password has been reset' : 'Enter your new password'}
          </Text>
        </View>

        {isSuccess ? (
          <View style={styles.form}>
            <Text
              style={[typography.body, { color: theme.colors.textSecondary, textAlign: 'center' }]}
            >
              Your password has been reset successfully. Redirecting to sign in...
            </Text>
            <Link href="/(auth)/login" asChild>
              <Button
                title="Go to Sign In"
                variant="outline"
                fullWidth
                style={{ marginTop: spacing['2xl'] }}
              />
            </Link>
          </View>
        ) : (
          <View style={styles.form}>
            <Controller
              control={control}
              name="newPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="New Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Min. 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  error={errors.newPassword?.message}
                />
              )}
            />
            <Text
              style={[
                typography.caption,
                { color: theme.colors.textSecondary, marginTop: spacing.xs },
              ]}
            >
              At least 8 characters, one lowercase letter, one uppercase letter, and one number
            </Text>
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Confirm New Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Re-enter your password"
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  containerStyle={{ marginTop: spacing.lg }}
                  error={errors.confirmPassword?.message}
                />
              )}
            />

            {serverError ? (
              <Text
                style={[
                  typography.caption,
                  { color: theme.colors.destructive, marginTop: spacing.sm },
                ]}
              >
                {serverError}
              </Text>
            ) : null}

            <Button
              title="Reset Password"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              fullWidth
              style={{ marginTop: spacing['2xl'] }}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing['2xl'],
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing['4xl'],
  },
  form: {},
});
