import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Check, X, RotateCcw, SlidersHorizontal } from 'lucide-react-native';
import { useTheme, typography, spacing, radius, shadows } from '@/lib/theme';
import type { AidProgram, Category } from '@/types';

interface SearchFilterPanelProps {
  visible: boolean;
  categories: Category[];
  aidPrograms: AidProgram[];
  selectedCategory: string;
  selectedAidProgram: string;
  onSelectCategory: (categoryId: string) => void;
  onSelectAidProgram: (aidProgramId: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function FilterTile({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.tile,
        {
          backgroundColor: active ? theme.colors.primary : theme.colors.surface,
          borderColor: active ? theme.colors.primary : theme.colors.border,
        },
      ]}
    >
      <View style={styles.tileContent}>
        <Text numberOfLines={2} style={[typography.captionMedium, { color: active ? '#fff' : theme.colors.text }]}>
          {label}
        </Text>
        {active ? <Check size={14} color="#fff" /> : null}
      </View>
    </TouchableOpacity>
  );
}

export function SearchFilterPanel({
  visible,
  categories,
  aidPrograms,
  selectedCategory,
  selectedAidProgram,
  onSelectCategory,
  onSelectAidProgram,
  onClearAll,
  onClose,
}: SearchFilterPanelProps) {
  const theme = useTheme();
  const selectedCount = Number(Boolean(selectedCategory)) + Number(Boolean(selectedAidProgram));
  const canClear = selectedCount > 0;

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
              shadowColor: theme.colors.text,
            },
          ]}
        >
          <View style={styles.sheetHandle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconBubble, { backgroundColor: theme.colors.primary + '18' }]}>
                <SlidersHorizontal size={16} color={theme.colors.primary} />
              </View>
              <View style={styles.headerText}>
                <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>Filters</Text>
                <Text style={[typography.small, { color: theme.colors.textSecondary }]}>
                  {selectedCount > 0 ? `${selectedCount} active` : 'Choose one category or aid program'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              style={[
                styles.closeButton,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <X size={16} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>Categories</Text>
              </View>
              <View style={styles.categoryGrid}>
                <FilterTile
                  label="All categories"
                  active={!selectedCategory}
                  onPress={() => onSelectCategory('')}
                />
                {categories.map((category) => {
                  const active = selectedCategory === category.categoryId;
                  return (
                    <FilterTile
                      key={category.categoryId}
                      label={category.categoryName}
                      active={active}
                      onPress={() => onSelectCategory(active ? '' : category.categoryId)}
                    />
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, styles.sectionSpacing]}>
              <View style={styles.sectionHeader}>
                <Text style={[typography.bodySemibold, { color: theme.colors.text }]}>Aid programs</Text>
              </View>
              <View style={styles.aidGrid}>
                <FilterTile
                  label="Any aid program"
                  active={!selectedAidProgram}
                  onPress={() => onSelectAidProgram('')}
                />
                {aidPrograms.map((program) => {
                  const active = selectedAidProgram === program.aidProgramId;
                  return (
                    <FilterTile
                      key={program.aidProgramId}
                      label={program.name}
                      active={active}
                      onPress={() => onSelectAidProgram(active ? '' : program.aidProgramId)}
                    />
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onClearAll}
              disabled={!canClear}
              style={[
                styles.resetButton,
                {
                  borderColor: canClear ? theme.colors.border : theme.colors.borderLight,
                  backgroundColor: canClear ? theme.colors.surface : theme.colors.borderLight,
                  opacity: canClear ? 1 : 0.5,
                },
              ]}
            >
              <RotateCcw size={14} color={canClear ? theme.colors.text : theme.colors.textTertiary} />
              <Text style={[styles.resetText, { color: canClear ? theme.colors.text : theme.colors.textTertiary }]}>
                Clear
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onClose}
              style={[styles.doneButton, { backgroundColor: theme.colors.primary }]}
            >
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
  },
  sheet: {
    maxHeight: '78%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    ...shadows.lg,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 56,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: '#CBD5E1',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBubble: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    marginTop: spacing.lg,
  },
  bodyContent: {
    paddingBottom: spacing.md,
  },
  section: {
    gap: spacing.sm,
  },
  sectionSpacing: {
    marginTop: spacing.lg,
  },
  sectionHeader: {
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  aidGrid: {
    gap: spacing.sm,
  },
  tile: {
    width: '48%',
    minHeight: 58,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  tileContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  resetButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 12,
  },
  resetText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  doneButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    paddingVertical: 12,
  },
  doneText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
});
