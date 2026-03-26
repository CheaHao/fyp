import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ChevronDown, RotateCcw, X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import type {
  DietaryTag,
  RecommendationPriority,
  SaraBasketFilters,
  Category,
} from '@/types';

// ─── Options ────────────────────────────────────────────────────────────────

const BUDGET_PRESETS = [20, 50, 100, 150, 200] as const;

const DIETARY_OPTIONS: { value: DietaryTag; label: string }[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
];

const PRIORITY_OPTIONS: { value: RecommendationPriority; label: string; desc: string }[] = [
  { value: 'cheapest', label: 'Cheapest', desc: 'Lowest prices first' },
  { value: 'best_value', label: 'Best Value', desc: 'Balance price, trend & preference' },
  { value: 'my_habits', label: 'My Habits', desc: 'Based on your purchase history' },
];

interface SaraFilterBarProps {
  filters: Partial<SaraBasketFilters>;
  supermarkets: { supermarketId: string; name: string }[];
  categories: Category[];
  onFiltersChange: (filters: Partial<SaraBasketFilters>) => void;
  onSubmit: (filters: SaraBasketFilters) => void;
  isPending: boolean;
}

// ─── Section label ──────────────────────────────────────────────────────────

function SectionLabel({ label, filled }: { label: string; filled: boolean }) {
  return (
    <View className="flex-row items-center gap-1 mb-2">
      <View className={`w-2 h-2 rounded-full ${filled ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-slate-600'}`} />
      <Text className="text-[13px] leading-[18px] font-semibold text-gray-700 dark:text-gray-300">
        {label}
      </Text>
    </View>
  );
}

// ─── Chip ───────────────────────────────────────────────────────────────────

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <View
        className={`px-3 py-[6px] rounded-full border mr-2 mb-2 ${
          active
            ? 'bg-primary-500/15 border-primary-500'
            : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700'
        }`}
      >
        <Text
          className={`text-[13px] leading-[18px] ${
            active
              ? 'text-primary-600 dark:text-primary-400 font-semibold'
              : 'text-gray-700 dark:text-gray-300'
          }`}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

// ─── Bottom sheet picker ────────────────────────────────────────────────────

function PickerSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="bg-white dark:bg-slate-950 rounded-t-2xl max-h-[60%] pb-8">
          <View className="flex-row items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-slate-700">
            <Text className="text-base font-semibold text-gray-900 dark:text-gray-50">{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

function PickerOption({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <View className={`px-5 py-3 ${selected ? 'bg-primary-500/10' : ''}`}>
        <Text
          className={`text-[15px] leading-5 ${
            selected
              ? 'text-primary-600 dark:text-primary-400 font-semibold'
              : 'text-gray-700 dark:text-gray-300'
          }`}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────

export function SaraFilterBar({
  filters,
  supermarkets,
  categories,
  onFiltersChange,
  onSubmit,
  isPending,
}: SaraFilterBarProps) {
  const theme = useTheme();
  const [showSupermarketSheet, setShowSupermarketSheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [customBudget, setCustomBudget] = useState('');

  // ─── Completeness check ────────────────────────────────────────────────

  const filledCount = [
    filters.budget != null && filters.budget > 0,
    !!filters.supermarketId,
    filters.dietaryTags != null, // empty array counts as "set" (no dietary restrictions)
    !!filters.priority,
  ].filter(Boolean).length;

  const allFilled = filledCount === 4;

  const handleSubmit = () => {
    if (!allFilled) return;
    onSubmit(filters as SaraBasketFilters);
  };

  const handleReset = useCallback(() => {
    onFiltersChange({});
    setCustomBudget('');
  }, [onFiltersChange]);

  // ─── Budget ─────────────────────────────────────────────────────────────

  const handleBudgetPreset = (amount: number) => {
    onFiltersChange({ ...filters, budget: amount });
    setCustomBudget('');
  };

  const handleCustomBudget = (text: string) => {
    setCustomBudget(text);
    const val = parseFloat(text);
    if (!isNaN(val) && val > 0) {
      onFiltersChange({ ...filters, budget: val });
    }
  };

  // ─── Dietary toggle ─────────────────────────────────────────────────────

  const toggleDietary = (tag: DietaryTag) => {
    const current = filters.dietaryTags ?? [];
    const next = current.includes(tag)
      ? current.filter((t) => t !== tag)
      : [...current, tag];
    onFiltersChange({ ...filters, dietaryTags: next });
  };

  const initDietaryIfNeeded = () => {
    if (filters.dietaryTags == null) {
      onFiltersChange({ ...filters, dietaryTags: [] });
    }
  };

  // ─── Category toggle ──────────────────────────────────────────────────

  const toggleCategory = (categoryId: string) => {
    const current = filters.categoryIds ?? [];
    const next = current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId];
    onFiltersChange({ ...filters, categoryIds: next });
  };

  // ─── Supermarket label ──────────────────────────────────────────────────

  const supermarketLabel =
    filters.supermarketId === 'all'
      ? 'All Supermarkets'
      : supermarkets.find((s) => s.supermarketId === filters.supermarketId)?.name ?? 'Select supermarket';

  return (
    <>
      <View className="mt-2">
        {/* Progress indicator */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-[12px] leading-[16px] text-gray-400 dark:text-gray-500">
            {filledCount}/4 filters set
          </Text>
          {filledCount > 0 ? (
            <Pressable onPress={handleReset}>
              <View className="flex-row items-center gap-1">
                <RotateCcw size={11} color="#EF4444" />
                <Text className="text-[12px] leading-[16px] text-red-500 font-medium">Reset</Text>
              </View>
            </Pressable>
          ) : null}
        </View>

        {/* 1. Budget */}
        <SectionLabel label="Budget (total basket)" filled={filters.budget != null && filters.budget > 0} />
        <View className="flex-row flex-wrap mb-1">
          {BUDGET_PRESETS.map((amount) => (
            <Chip
              key={amount}
              label={`RM${amount}`}
              active={filters.budget === amount && !customBudget}
              onPress={() => handleBudgetPreset(amount)}
            />
          ))}
        </View>
        <View className="flex-row items-center mb-4">
          <Text className="text-[13px] text-gray-500 dark:text-gray-400 mr-2">Custom:</Text>
          <TextInput
            className="border border-gray-200 dark:border-slate-700 rounded-lg px-3 py-[5px] text-[13px] text-gray-900 dark:text-gray-100 bg-white dark:bg-slate-900 w-24"
            placeholder="RM"
            keyboardType="numeric"
            value={customBudget}
            onChangeText={handleCustomBudget}
          />
        </View>

        {/* 2. Supermarket */}
        <SectionLabel label="Supermarket" filled={!!filters.supermarketId} />
        <Pressable onPress={() => setShowSupermarketSheet(true)}>
          <View className="flex-row items-center justify-between px-3 py-[10px] rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-4">
            <Text
              className={`text-[14px] leading-[19px] ${
                filters.supermarketId
                  ? 'text-gray-900 dark:text-gray-100'
                  : 'text-gray-400 dark:text-gray-500'
              }`}
            >
              {supermarketLabel}
            </Text>
            <ChevronDown size={16} color={theme.colors.textSecondary} />
          </View>
        </Pressable>

        {/* 2b. Category Filter (optional) */}
        <SectionLabel
          label={`Categories${(filters.categoryIds?.length ?? 0) > 0 ? ` (${filters.categoryIds!.length})` : ' (All)'}`}
          filled={(filters.categoryIds?.length ?? 0) > 0}
        />
        <Pressable onPress={() => setShowCategorySheet(true)}>
          <View className="flex-row items-center justify-between px-3 py-[10px] rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 mb-1">
            <Text
              className={`text-[14px] leading-[19px] flex-1 mr-2 ${
                (filters.categoryIds?.length ?? 0) > 0
                  ? 'text-gray-900 dark:text-gray-100'
                  : 'text-gray-400 dark:text-gray-500'
              }`}
              numberOfLines={1}
            >
              {(filters.categoryIds?.length ?? 0) > 0
                ? categories
                    .filter((c) => filters.categoryIds!.includes(c.categoryId))
                    .map((c) => c.categoryName)
                    .join(', ')
                : 'All categories'}
            </Text>
            <ChevronDown size={16} color={theme.colors.textSecondary} />
          </View>
        </Pressable>
        <Text className="text-[11px] leading-[15px] text-gray-400 dark:text-gray-500 mb-4">
          Optional — leave empty to include all eligible categories
        </Text>

        {/* 3. Dietary Tags (multi-select, empty = no restrictions) */}
        <SectionLabel label="Dietary Needs" filled={filters.dietaryTags != null} />
        {filters.dietaryTags == null ? (
          <Pressable onPress={initDietaryIfNeeded}>
            <Text className="text-[13px] text-primary-500 dark:text-primary-400 mb-2">
              Tap to set (leave empty for no restrictions)
            </Text>
          </Pressable>
        ) : (
          <View className="flex-row flex-wrap mb-1">
            {DIETARY_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                label={opt.label}
                active={filters.dietaryTags?.includes(opt.value)}
                onPress={() => toggleDietary(opt.value)}
              />
            ))}
            {(filters.dietaryTags?.length ?? 0) === 0 ? (
              <Text className="text-[12px] text-gray-400 dark:text-gray-500 ml-1 self-center">
                No restrictions
              </Text>
            ) : null}
          </View>
        )}
        <View className="mb-4" />

        {/* 4. Priority */}
        <SectionLabel label="Recommendation Priority" filled={!!filters.priority} />
        <View className="mb-4">
          {PRIORITY_OPTIONS.map((opt) => (
            <Pressable
              key={opt.value}
              onPress={() => onFiltersChange({ ...filters, priority: opt.value })}
            >
              <View
                className={`px-3 py-[10px] rounded-lg border mb-2 ${
                  filters.priority === opt.value
                    ? 'bg-primary-500/10 border-primary-500'
                    : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700'
                }`}
              >
                <Text
                  className={`text-[14px] leading-[19px] font-semibold ${
                    filters.priority === opt.value
                      ? 'text-primary-600 dark:text-primary-400'
                      : 'text-gray-800 dark:text-gray-200'
                  }`}
                >
                  {opt.label}
                </Text>
                <Text className="text-[12px] leading-[16px] text-gray-500 dark:text-gray-400 mt-[2px]">
                  {opt.desc}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Submit button */}
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!allFilled || isPending}
          activeOpacity={0.8}
        >
          <View
            className={`py-3 rounded-xl items-center ${
              allFilled && !isPending
                ? 'bg-primary-500'
                : 'bg-gray-200 dark:bg-slate-700'
            }`}
          >
            <Text
              className={`text-[15px] font-semibold ${
                allFilled && !isPending
                  ? 'text-white'
                  : 'text-gray-400 dark:text-gray-500'
              }`}
            >
              {isPending ? 'Finding best products…' : 'Get Recommendations'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Supermarket picker sheet */}
      <PickerSheet
        visible={showSupermarketSheet}
        title="Select Supermarket"
        onClose={() => setShowSupermarketSheet(false)}
      >
        <ScrollView>
          <PickerOption
            label="All Supermarkets"
            selected={filters.supermarketId === 'all'}
            onPress={() => {
              onFiltersChange({ ...filters, supermarketId: 'all' });
              setShowSupermarketSheet(false);
            }}
          />
          {supermarkets.map((sm) => (
            <PickerOption
              key={sm.supermarketId}
              label={sm.name}
              selected={filters.supermarketId === sm.supermarketId}
              onPress={() => {
                onFiltersChange({ ...filters, supermarketId: sm.supermarketId });
                setShowSupermarketSheet(false);
              }}
            />
          ))}
          {supermarkets.length === 0 ? (
            <View className="px-5 py-6 items-center">
              <Text className="text-[14px] text-gray-400 dark:text-gray-500">
                No eligible supermarkets found
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </PickerSheet>

      {/* Category picker sheet (multi-select) */}
      <PickerSheet
        visible={showCategorySheet}
        title="Select Categories"
        onClose={() => setShowCategorySheet(false)}
      >
        <ScrollView>
          {categories.map((cat) => {
            const selected = filters.categoryIds?.includes(cat.categoryId) ?? false;
            return (
              <PickerOption
                key={cat.categoryId}
                label={cat.categoryName}
                selected={selected}
                onPress={() => toggleCategory(cat.categoryId)}
              />
            );
          })}
          {categories.length === 0 ? (
            <View className="px-5 py-6 items-center">
              <Text className="text-[14px] text-gray-400 dark:text-gray-500">
                No categories found
              </Text>
            </View>
          ) : null}
          {categories.length > 0 && (filters.categoryIds?.length ?? 0) > 0 ? (
            <Pressable
              onPress={() => onFiltersChange({ ...filters, categoryIds: [] })}
            >
              <View className="px-5 py-3 border-t border-gray-200 dark:border-slate-700">
                <Text className="text-[14px] text-red-500 font-medium text-center">
                  Clear selection (use all)
                </Text>
              </View>
            </Pressable>
          ) : null}
        </ScrollView>
      </PickerSheet>
    </>
  );
}
