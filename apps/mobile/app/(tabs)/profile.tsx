import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { User, Wallet, BarChart3, Heart, MapPin, LogOut, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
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
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className="flex-row items-center justify-between py-4 px-4"
    >
      <View className="flex-row items-center gap-3">
        {icon}
        <Text
          className={`text-[15px] leading-5 ${destructive ? 'text-red-500' : 'text-gray-900 dark:text-gray-50'}`}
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
      className="flex-1 bg-white dark:bg-slate-950"
      contentContainerStyle={{ padding: 24, gap: 16 }}
    >
      {/* Profile header */}
      <View className="items-center py-5">
        <Avatar name={user?.email || 'User'} size={64} />
        <Text className="text-xl font-bold text-gray-900 dark:text-gray-50 mt-3">
          {user?.email?.split('@')[0]}
        </Text>
        <Text className="text-[15px] leading-5 text-gray-500 dark:text-gray-400">
          {user?.email}
        </Text>
      </View>

      <Divider />

      {/* Menu */}
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <MenuItem
          icon={<Wallet size={20} color={theme.colors.primary} />}
          label="Spending History"
          onPress={() => router.push('/spending/add')}
        />
        <View className="h-px ml-[52px] bg-gray-100 dark:bg-slate-800" />
        <MenuItem
          icon={<BarChart3 size={20} color={theme.colors.primary} />}
          label="Analytics"
          onPress={() => router.push('/spending/analytics')}
        />
        <View className="h-px ml-[52px] bg-gray-100 dark:bg-slate-800" />
        <MenuItem
          icon={<Heart size={20} color={theme.colors.primary} />}
          label="Aid Programs"
          onPress={() => router.push('/aid/programs')}
        />
        <View className="h-px ml-[52px] bg-gray-100 dark:bg-slate-800" />
        <MenuItem
          icon={<MapPin size={20} color={theme.colors.primary} />}
          label="Store Locator"
          onPress={() => router.push('/stores/map')}
        />
      </Card>

      <Card padded={false} style={{ overflow: 'hidden' }}>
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
