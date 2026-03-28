import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronDown, RotateCcw, X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { formatPrice } from '@/lib/utils';
import type { DietaryTag, RecommendationPriority, SaraBasketFilters, Category } from '@/types';

const BUDGET_PRESETS = [20, 50, 100, 150, 200] as const;

const DIETARY_OPTIONS: { value: DietaryTag; label: string }[] = [
  { value: 'halal', label: 'Halal' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
];

const PRIORITY_OPTIONS: { value: RecommendationPriority; label: string; desc: string }[] = [
  { value: 'cheapest', label: 'Cheapest', desc: 'Focus on the lowest prices.' },
  { value: 'best_value', label: 'Best value', desc: 'Balance price, trend, and overall value.' },
  { value: 'my_habits', label: 'My habits', desc: 'Lean into what you usually buy.' },
];

interface SaraFilterBarProps {
  filters: Partial<SaraBasketFilters>;
  supermarkets: { supermarketId: string; name: string }[];
  categories: Category[];
  onFiltersChange: (filters: Partial<SaraBasketFilters>) => void;
  onSubmit: (filters: SaraBasketFilters) => void;
  isPending: boolean;
}

function SummaryChip({ label }: { label: string }) {
  return (
    <View className="mr-2 mb-2 rounded-full border border-primary-500/20 bg-primary-500/10 px-3 py-1.5">
      <Text className="text-[12px] font-medium text-primary-600 dark:text-primary-400">
        {label}
      </Text>
    </View>
  );
}

function FilterRow({
  label,
  value,
  helper,
  filled,
  required = false,
  onPress,
}: {
  label: string;
  value: string;
  helper: string;
  filled: boolean;
  required?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <View
        className={`mb-3 rounded-2xl border px-4 py-4 ${
          filled
            ? 'border-primary-500/30 bg-primary-500/10'
            : 'border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900'
        }`}
      >
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <View className="mb-1 flex-row items-center gap-2">
              <Text className="text-[13px] font-bold uppercase tracking-[0.6px] text-primary-600 dark:text-primary-400">
                {label}
              </Text>
              <View
                className={`rounded-full px-2 py-1 ${
                  required ? 'bg-amber-500/15' : 'bg-gray-100 dark:bg-slate-800'
                }`}
              >
                <Text
                  className={`text-[10px] font-semibold ${
                    required
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-gray-500 dark:text-gray-400'
                  }`}
                >
                  {required ? 'Required' : 'Optional'}
                </Text>
              </View>
            </View>
            <Text
              className={`text-[15px] font-semibold ${
                filled ? 'text-gray-900 dark:text-gray-50' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {value}
            </Text>
            <Text className="mt-1 text-[12px] leading-[17px] text-gray-500 dark:text-gray-400">
              {helper}
            </Text>
          </View>
          <View className="mt-1 items-center gap-2">
            {filled ? <Check size={16} color="#2B8A3E" /> : null}
            <ChevronDown size={18} color="#6B7280" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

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
        className={`mb-2 mr-2 rounded-full border px-3 py-2 ${
          active
            ? 'border-primary-500 bg-primary-500/15'
            : 'border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900'
        }`}
      >
        <Text
          className={`text-[13px] ${
            active
              ? 'font-semibold text-primary-600 dark:text-primary-400'
              : 'text-gray-700 dark:text-gray-300'
          }`}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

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
        <View style={styles.sheetContainer}>
          <View className="flex-1 rounded-t-[28px] bg-white dark:bg-slate-950">
            <View className="flex-row items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-slate-700">
              <Text className="text-base font-semibold text-gray-900 dark:text-gray-50">
                {title}
              </Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <X size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <View style={styles.sheetBody}>{children}</View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function PickerOption({
  label,
  selected,
  onPress,
  description,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  description?: string;
}) {
  return (
    <Pressable onPress={onPress}>
      <View
        className={`flex-row items-start gap-3 border-b border-gray-100 px-5 py-4 dark:border-slate-800 ${
          selected ? 'bg-primary-500/10' : ''
        }`}
      >
        <View className="flex-1">
          <Text
            className={`text-[15px] font-semibold ${
              selected
                ? 'text-primary-600 dark:text-primary-400'
                : 'text-gray-800 dark:text-gray-200'
            }`}
          >
            {label}
          </Text>
          {description ? (
            <Text className="mt-1 text-[12px] leading-[17px] text-gray-500 dark:text-gray-400">
              {description}
            </Text>
          ) : null}
        </View>
        {selected ? <Check size={18} color="#2B8A3E" /> : null}
      </View>
    </Pressable>
  );
}

export function SaraFilterBar({
  filters,
  supermarkets,
  categories,
  onFiltersChange,
  onSubmit,
  isPending,
}: SaraFilterBarProps) {
  const theme = useTheme();
  const [showBudgetSheet, setShowBudgetSheet] = useState(false);
  const [showSupermarketSheet, setShowSupermarketSheet] = useState(false);
  const [showPrioritySheet, setShowPrioritySheet] = useState(false);
  const [showDietarySheet, setShowDietarySheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [customBudget, setCustomBudget] = useState('');

  const requiredCount = [
    filters.budget != null && filters.budget > 0,
    !!filters.supermarketId,
    !!filters.priority,
  ].filter(Boolean).length;
  const allFilled = requiredCount === 3;

  const supermarketLabel =
    filters.supermarketId === 'all'
      ? 'All supermarkets'
      : (supermarkets.find((item) => item.supermarketId === filters.supermarketId)?.name ??
        'Choose a supermarket');

  const priorityLabel =
    PRIORITY_OPTIONS.find((item) => item.value === filters.priority)?.label ?? 'Choose a priority';

  const dietaryLabel = useMemo(() => {
    if (!filters.dietaryTags || filters.dietaryTags.length === 0) {
      return 'No dietary restrictions';
    }

    return DIETARY_OPTIONS.filter((item) => filters.dietaryTags?.includes(item.value))
      .map((item) => item.label)
      .join(', ');
  }, [filters.dietaryTags]);

  const categoryLabel = useMemo(() => {
    if (!filters.categoryIds || filters.categoryIds.length === 0) {
      return 'All eligible categories';
    }

    const selectedNames = categories
      .filter((item) => filters.categoryIds?.includes(item.categoryId))
      .map((item) => item.categoryName);

    if (selectedNames.length <= 2) {
      return selectedNames.join(', ');
    }

    return `${selectedNames.length} categories selected`;
  }, [categories, filters.categoryIds]);

  const openBudgetSheet = useCallback(() => {
    const isPresetBudget = BUDGET_PRESETS.some((amount) => amount === filters.budget);
    setCustomBudget(
      filters.budget != null && filters.budget > 0 && !isPresetBudget ? String(filters.budget) : '',
    );
    setShowBudgetSheet(true);
  }, [filters.budget]);

  const handleReset = useCallback(() => {
    onFiltersChange({});
    setCustomBudget('');
  }, [onFiltersChange]);

  const handleBudgetPreset = useCallback(
    (amount: number) => {
      onFiltersChange({ ...filters, budget: amount });
      setCustomBudget('');
      setShowBudgetSheet(false);
    },
    [filters, onFiltersChange],
  );

  const applyCustomBudget = useCallback(() => {
    const parsed = Number.parseFloat(customBudget);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onFiltersChange({ ...filters, budget: parsed });
    setShowBudgetSheet(false);
  }, [customBudget, filters, onFiltersChange]);

  const toggleDietary = useCallback(
    (tag: DietaryTag) => {
      const current = filters.dietaryTags ?? [];
      const next = current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag];
      onFiltersChange({ ...filters, dietaryTags: next });
    },
    [filters, onFiltersChange],
  );

  const toggleCategory = useCallback(
    (categoryId: string) => {
      const current = filters.categoryIds ?? [];
      const next = current.includes(categoryId)
        ? current.filter((item) => item !== categoryId)
        : [...current, categoryId];
      onFiltersChange({ ...filters, categoryIds: next });
    },
    [filters, onFiltersChange],
  );

  const handleSubmit = useCallback(() => {
    if (!allFilled) return;

    onSubmit({
      budget: filters.budget!,
      supermarketId: filters.supermarketId!,
      priority: filters.priority!,
      dietaryTags: filters.dietaryTags ?? [],
      categoryIds: filters.categoryIds ?? [],
    });
  }, [allFilled, filters, onSubmit]);

  return (
    <>
      <View className="mt-4">
        <View className="mb-4 rounded-2xl border border-primary-500/15 bg-primary-500/10 px-4 py-4">
          <View>
            <View>
              <Text className="text-[14px] font-semibold text-gray-900 dark:text-gray-50">
                Build your basket
              </Text>
              <Text className="mt-1 text-[12px] leading-[17px] text-gray-500 dark:text-gray-400">
                Pick the 3 required filters, then refine with dietary and category preferences.
              </Text>
            </View>
          </View>

          <View className="mt-4 flex-row">
            {[0, 1, 2].map((step) => (
              <View
                key={step}
                className={`mr-2 h-2 flex-1 rounded-full ${
                  step < requiredCount ? 'bg-primary-500' : 'bg-gray-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </View>

          <Text className="mt-3 text-[12px] font-medium text-gray-600 dark:text-gray-300">
            {requiredCount}/3 required filters ready
          </Text>

          <View className="mt-3 flex-row flex-wrap">
            {filters.budget ? <SummaryChip label={formatPrice(filters.budget)} /> : null}
            {filters.supermarketId ? <SummaryChip label={supermarketLabel} /> : null}
            {filters.priority ? <SummaryChip label={priorityLabel} /> : null}
            {(filters.dietaryTags?.length ?? 0) > 0 ? <SummaryChip label={dietaryLabel} /> : null}
            {(filters.categoryIds?.length ?? 0) > 0 ? <SummaryChip label={categoryLabel} /> : null}
          </View>

          {requiredCount > 0 ? (
            <Pressable onPress={handleReset}>
              <View className="mt-4 flex-row items-center justify-between rounded-2xl border border-red-200 bg-white px-4 py-3 dark:border-red-500/30 dark:bg-slate-900">
                <View className="flex-row items-center gap-3">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-red-50 dark:bg-red-500/10">
                    <RotateCcw size={15} color="#EF4444" />
                  </View>
                  <View>
                    <Text className="text-[13px] font-bold text-red-500">Clear all filters</Text>
                    <Text className="mt-0.5 text-[11px] leading-[15px] text-gray-500 dark:text-gray-400">
                      Start over and build a new basket setup
                    </Text>
                  </View>
                </View>
                <Text className="text-[12px] font-semibold uppercase tracking-[0.4px] text-red-500">
                  Reset
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>

        <FilterRow
          label="Budget"
          value={filters.budget ? formatPrice(filters.budget) : 'Choose a basket budget'}
          helper="Tap to choose a preset or enter a custom amount."
          filled={filters.budget != null && filters.budget > 0}
          required
          onPress={openBudgetSheet}
        />

        <FilterRow
          label="Supermarket"
          value={supermarketLabel}
          helper="Limit the basket to one store or compare across all eligible supermarkets."
          filled={!!filters.supermarketId}
          required
          onPress={() => setShowSupermarketSheet(true)}
        />

        <FilterRow
          label="Priority"
          value={priorityLabel}
          helper="Tell us whether price, value, or your usual habits matter most."
          filled={!!filters.priority}
          required
          onPress={() => setShowPrioritySheet(true)}
        />

        <FilterRow
          label="Dietary"
          value={dietaryLabel}
          helper="Optional. Leave this open to include every eligible product."
          filled={(filters.dietaryTags?.length ?? 0) > 0}
          onPress={() => setShowDietarySheet(true)}
        />

        <FilterRow
          label="Categories"
          value={categoryLabel}
          helper="Optional. Narrow the basket to a few category groups."
          filled={(filters.categoryIds?.length ?? 0) > 0}
          onPress={() => setShowCategorySheet(true)}
        />

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!allFilled || isPending}
          activeOpacity={0.85}
        >
          <View
            className={`mt-2 items-center rounded-2xl px-4 py-4 ${
              allFilled && !isPending ? 'bg-primary-500' : 'bg-gray-200 dark:bg-slate-700'
            }`}
          >
            <Text
              className={`text-[15px] font-semibold ${
                allFilled && !isPending ? 'text-white' : 'text-gray-400 dark:text-gray-500'
              }`}
            >
              {isPending ? 'Finding the best basket...' : 'Get Recommendations'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <PickerSheet
        visible={showBudgetSheet}
        title="Choose budget"
        onClose={() => setShowBudgetSheet(false)}
      >
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18 }}>
          <Text className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
            Quick picks for common SARA basket sizes.
          </Text>
          <View className="mt-4 flex-row flex-wrap">
            {BUDGET_PRESETS.map((amount) => (
              <Chip
                key={amount}
                label={`RM${amount}`}
                active={filters.budget === amount}
                onPress={() => handleBudgetPreset(amount)}
              />
            ))}
          </View>

          <View className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4 dark:border-slate-700 dark:bg-slate-900">
            <Text className="text-[13px] font-semibold text-gray-800 dark:text-gray-200">
              Custom amount
            </Text>
            <Text className="mt-1 text-[12px] leading-[17px] text-gray-500 dark:text-gray-400">
              Enter any amount above RM1.
            </Text>
            <TextInput
              className="mt-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-[14px] text-gray-900 dark:border-slate-700 dark:bg-slate-950 dark:text-gray-100"
              placeholder="e.g. 75"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="numeric"
              value={customBudget}
              onChangeText={setCustomBudget}
            />
            <TouchableOpacity
              onPress={applyCustomBudget}
              disabled={!Number.isFinite(Number.parseFloat(customBudget))}
              activeOpacity={0.85}
            >
              <View
                className={`mt-3 items-center rounded-xl px-4 py-3 ${
                  Number.isFinite(Number.parseFloat(customBudget))
                    ? 'bg-primary-500'
                    : 'bg-gray-200 dark:bg-slate-700'
                }`}
              >
                <Text
                  className={`text-[14px] font-semibold ${
                    Number.isFinite(Number.parseFloat(customBudget))
                      ? 'text-white'
                      : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  Apply custom budget
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </PickerSheet>

      <PickerSheet
        visible={showSupermarketSheet}
        title="Choose supermarket"
        onClose={() => setShowSupermarketSheet(false)}
      >
        <ScrollView>
          <PickerOption
            label="All supermarkets"
            description="Compare across every eligible supermarket."
            selected={filters.supermarketId === 'all'}
            onPress={() => {
              onFiltersChange({ ...filters, supermarketId: 'all' });
              setShowSupermarketSheet(false);
            }}
          />
          {supermarkets.map((item) => (
            <PickerOption
              key={item.supermarketId}
              label={item.name}
              selected={filters.supermarketId === item.supermarketId}
              onPress={() => {
                onFiltersChange({ ...filters, supermarketId: item.supermarketId });
                setShowSupermarketSheet(false);
              }}
            />
          ))}
          {supermarkets.length === 0 ? (
            <View className="items-center px-5 py-8">
              <Text className="text-[14px] text-gray-400 dark:text-gray-500">
                No eligible supermarkets found
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </PickerSheet>

      <PickerSheet
        visible={showPrioritySheet}
        title="Choose priority"
        onClose={() => setShowPrioritySheet(false)}
      >
        <ScrollView>
          {PRIORITY_OPTIONS.map((item) => (
            <PickerOption
              key={item.value}
              label={item.label}
              description={item.desc}
              selected={filters.priority === item.value}
              onPress={() => {
                onFiltersChange({ ...filters, priority: item.value });
                setShowPrioritySheet(false);
              }}
            />
          ))}
        </ScrollView>
      </PickerSheet>

      <PickerSheet
        visible={showDietarySheet}
        title="Dietary preferences"
        onClose={() => setShowDietarySheet(false)}
      >
        <View className="flex-1">
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 }}
            style={styles.sheetScroll}
          >
            <Text className="text-[13px] leading-[18px] text-gray-500 dark:text-gray-400">
              Pick any dietary filters to narrow the basket. Leave everything off to include all
              eligible items.
            </Text>
            <View className="mt-4 flex-row flex-wrap">
              {DIETARY_OPTIONS.map((item) => (
                <Chip
                  key={item.value}
                  label={item.label}
                  active={filters.dietaryTags?.includes(item.value)}
                  onPress={() => toggleDietary(item.value)}
                />
              ))}
            </View>
          </ScrollView>
          <View className="border-t border-gray-200 px-5 pb-2 pt-4 dark:border-slate-700">
            <TouchableOpacity
              onPress={() => onFiltersChange({ ...filters, dietaryTags: [] })}
              activeOpacity={0.85}
            >
              <View className="items-center rounded-xl border border-gray-200 px-4 py-3 dark:border-slate-700">
                <Text className="text-[14px] font-semibold text-gray-700 dark:text-gray-300">
                  Use no restrictions
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowDietarySheet(false)} activeOpacity={0.85}>
              <View className="mt-3 items-center rounded-xl bg-primary-500 px-4 py-3">
                <Text className="text-[14px] font-semibold text-white">Done</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </PickerSheet>

      <PickerSheet
        visible={showCategorySheet}
        title="Choose categories"
        onClose={() => setShowCategorySheet(false)}
      >
        <View className="flex-1">
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 12 }}
            style={styles.sheetScroll}
          >
            {categories.map((item) => (
              <PickerOption
                key={item.categoryId}
                label={item.categoryName}
                selected={filters.categoryIds?.includes(item.categoryId) ?? false}
                onPress={() => toggleCategory(item.categoryId)}
              />
            ))}
            {categories.length === 0 ? (
              <View className="items-center px-5 py-8">
                <Text className="text-[14px] text-gray-400 dark:text-gray-500">
                  No categories found
                </Text>
              </View>
            ) : null}
          </ScrollView>
          {categories.length > 0 ? (
            <View className="border-t border-gray-200 px-5 pb-2 pt-4 dark:border-slate-700">
              <TouchableOpacity
                onPress={() => onFiltersChange({ ...filters, categoryIds: [] })}
                activeOpacity={0.85}
              >
                <View className="items-center rounded-xl border border-gray-200 px-4 py-3 dark:border-slate-700">
                  <Text className="text-[14px] font-semibold text-gray-700 dark:text-gray-300">
                    Clear category filter
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowCategorySheet(false)} activeOpacity={0.85}>
                <View className="mt-3 items-center rounded-xl bg-primary-500 px-4 py-3">
                  <Text className="text-[14px] font-semibold text-white">Done</Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </PickerSheet>
    </>
  );
}

const styles = StyleSheet.create({
  sheetContainer: {
    height: '72%',
    minHeight: 320,
  },
  sheetBody: {
    flex: 1,
  },
  sheetScroll: {
    flex: 1,
    minHeight: 0,
  },
});
