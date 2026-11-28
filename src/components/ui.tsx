import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Category } from '@/lib/types';

export const C = {
  bg: '#FBF7F2',
  card: '#FFFFFF',
  text: '#2B2622',
  muted: '#7A716A',
  border: '#ECE4DA',
  primary: '#E2603B',
  primarySoft: '#FBE3D9',
  green: '#3E8E5A',
  greenSoft: '#DFF0E4',
  star: '#F2A51A',
  danger: '#C0392B',
};

export const CATEGORY_STYLE: Record<Category, { emoji: string; label: string; color: string }> = {
  fleisch: { emoji: '🥩', label: 'Fleisch', color: '#F6D5CF' },
  gefluegel: { emoji: '🍗', label: 'Geflügel', color: '#F8E6C8' },
  fisch: { emoji: '🐟', label: 'Fisch', color: '#D3E6F5' },
  vegetarisch: { emoji: '🥕', label: 'Vegetarisch', color: '#DFF0E4' },
  vegan: { emoji: '🌱', label: 'Vegan', color: '#D8F0D0' },
};

export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const inner = <View style={[padded && { padding: 16, gap: 12 }]}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right']}>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={s.title}>{children}</Text>;
}

export function H2({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
      <Text style={s.h2}>{children}</Text>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[{ color: C.muted, fontSize: 14 }, style]}>{children}</Text>;
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: C.primary, secondary: C.primarySoft, ghost: 'transparent', danger: '#FBE0DD' }[variant];
  const fg = { primary: '#fff', secondary: C.primary, ghost: C.primary, danger: C.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        small && { paddingVertical: 8, paddingHorizontal: 12 },
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 16 }}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 4 }}>
      {props.label ? <Text style={{ fontWeight: '600', color: C.text }}>{props.label}</Text> : null}
      <TextInput
        placeholderTextColor={C.muted}
        {...props}
        style={[s.input, props.multiline && { minHeight: 100, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: C.primary, borderColor: C.primary }]}>
      <Text style={{ color: active ? '#fff' : C.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  const c = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.vegetarisch;
  return (
    <View style={[s.badge, { backgroundColor: c.color }]}>
      <Text style={{ fontSize: 12 }}>
        {c.emoji} {c.label}
      </Text>
    </View>
  );
}

export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} hitSlop={4}>
          <Text style={{ fontSize: size, color: n <= Math.round(value) ? C.star : '#DDD3C7' }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function RecipeThumb({ uri, emoji, size = 64 }: { uri?: string | null; emoji?: string; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 12 }} contentFit="cover" />;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: C.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontSize: size / 2.2 }}>{emoji ?? '🍽️'}</Text>
    </View>
  );
}

export function Empty({ emoji, text, action }: { emoji: string; text: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
      <Text style={{ fontSize: 48 }}>{emoji}</Text>
      <Text style={{ color: C.muted, textAlign: 'center', fontSize: 15 }}>{text}</Text>
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={C.primary} />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

const s = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700', color: C.text },
  h2: { fontSize: 18, fontWeight: '700', color: C.text },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
    gap: 6,
  },
  button: { borderRadius: 12, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.text,
  },
  chip: { borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
});
