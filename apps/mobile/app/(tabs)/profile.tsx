import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { User, Wallet, BarChart3, Heart, MapPin, LogOut, ChevronRight } from 'lucide-react-native';
import { useTheme, typography, spacing, radius } from '@/lib/theme';
import { useAuth } from '@/contexts/auth-context';
import { Avatar, Card, Divider } from '@/components/ui';

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

function MenuItem({ icon, label, onPress, destructive }: MenuItemProps) {
  const theme = useTheme();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={styles.menuItem}>
      <View style={styles.menuLeft}>
        {icon}
        <Text
          style={[
            typography.body,
            { color: destructive ? theme.colors.destructive : theme.colors.text },
          ]}
        >
          {label}
        </Text>
      </View>
      <ChevronRight
        size={18}
        color={destructive ? theme.colors.destructive : theme.colors.textTertiary}
      />
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Profile header */}
      <View style={styles.profileHeader}>
        <Avatar name={user?.email || 'User'} size={64} />
        <Text style={[typography.h2, { color: theme.colors.text, marginTop: spacing.md }]}>
          {user?.email?.split('@')[0]}
        </Text>
        <Text style={[typography.body, { color: theme.colors.textSecondary }]}>{user?.email}</Text>
      </View>

      <Divider />

      {/* Menu */}
      <Card padded={false} style={styles.menuCard}>
        <MenuItem
          icon={<Wallet size={20} color={theme.colors.primary} />}
          label="Spending History"
          onPress={() => router.push('/spending/add')}
        />
        <View style={[styles.separator, { backgroundColor: theme.colors.borderLight }]} />
        <MenuItem
          icon={<BarChart3 size={20} color={theme.colors.primary} />}
          label="Analytics"
          onPress={() => router.push('/spending/analytics')}
        />
        <View style={[styles.separator, { backgroundColor: theme.colors.borderLight }]} />
        <MenuItem
          icon={<Heart size={20} color={theme.colors.primary} />}
          label="Aid Programs"
          onPress={() => router.push('/aid/programs')}
        />
        <View style={[styles.separator, { backgroundColor: theme.colors.borderLight }]} />
        <MenuItem
          icon={<MapPin size={20} color={theme.colors.primary} />}
          label="Store Locator"
          onPress={() => router.push('/stores/map')}
        />
      </Card>

      <Card padded={false} style={styles.menuCard}>
        <MenuItem
          icon={<LogOut size={20} color={theme.colors.destructive} />}
          label="Sign Out"
          onPress={handleLogout}
          destructive
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing['2xl'],
    gap: spacing.lg,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  menuCard: {
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg + 20 + spacing.md,
  },
});
