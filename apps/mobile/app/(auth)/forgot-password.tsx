import React, { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { apiClient, ApiError } from '@/lib/api-client';
import { useTheme, typography, spacing, colors } from '@/lib/theme';
import { Button, Input } from '@/components/ui';

const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Please enter a valid email'),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError('');
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: values.email.trim() });
      setIsSuccess(true);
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

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[typography.h1, { color: theme.colors.primary }]}>Forgot Password</Text>
          <Text
            style={[typography.body, { color: theme.colors.textSecondary, marginTop: spacing.sm }]}
          >
            {isSuccess
              ? 'Check your email for a reset link'
              : 'Enter your email to receive a reset link'}
          </Text>
        </View>

        {isSuccess ? (
          <View style={styles.form}>
            <Text
              style={[typography.body, { color: theme.colors.textSecondary, textAlign: 'center' }]}
            >
              If an account exists with that email, we&apos;ve sent a password reset link. Please
              check your inbox and spam folder.
            </Text>
            <Link href="/(auth)/login" asChild>
              <Button
                title="Back to Sign In"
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
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="your@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  error={errors.email?.message}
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
              title="Send Reset Link"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              fullWidth
              style={{ marginTop: spacing['2xl'] }}
            />
          </View>
        )}

        <View style={styles.footer}>
          <Text style={[typography.body, { color: theme.colors.textSecondary }]}>
            Remember your password?{' '}
          </Text>
          <Link
            href="/(auth)/login"
            style={[
              typography.bodySemibold,
              { color: colors.primary[500], textDecorationLine: 'underline' },
            ]}
          >
            Sign In
          </Link>
        </View>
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing['3xl'],
  },
});
