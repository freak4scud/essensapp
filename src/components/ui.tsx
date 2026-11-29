import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Children, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/lib/i18n';
import type { Category } from '@/lib/types';

// Ruhiges Pastell-Design in Blau-Grau: hell, klar, freundlich.
export const C = {
  bg: '#F2F5F8',
  card: '#FFFFFF',
  text: '#2B3846',
  muted: '#6A7886',
  border: '#DDE5ED',
  primary: '#557A9F',
  primaryDark: '#3F6286',
  primarySoft: '#E3ECF5',
  accent: '#9DB8CF',
  green: '#4F8F71',
  greenSoft: '#E0EFE7',
  star: '#EDB24A',
  starOff: '#D7DFE7',
  danger: '#B5485F',
  dangerSoft: '#F7E3E7',
  warnBg: '#FBF3E6',
  warnBorder: '#E8CFA2',
  warnText: '#8C6220',
};

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Einheitliche Linien-Icons statt Emojis. */
export function Icon({ name, size = 18, color = C.primary }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

/** Emoji am Textanfang -> passendes Icon (gilt für Knöpfe, Chips, Überschriften). */
export const EMOJI_ICON: Record<string, IconName> = {
  '🛒': 'cart-outline',
  '📖': 'book-open-variant',
  '👍': 'thumb-up-outline',
  '📅': 'calendar-month-outline',
  '⏱': 'clock-outline',
  '💭': 'heart-outline',
  '✅': 'check-circle-outline',
  '👩‍🍳': 'chef-hat',
  '💡': 'magnify',
  '🔎': 'magnify',
  '🗑': 'trash-can-outline',
  '🗳': 'vote-outline',
  '⚖️': 'scale-balance',
  '✍️': 'tune-variant',
  '🍲': 'pot-steam-outline',
  '🎲': 'dice-5-outline',
  '🌐': 'web',
  '🌍': 'earth',
  '✏️': 'pencil-outline',
  '🎉': 'party-popper',
  '🚫': 'filter-remove-outline',
  '📋': 'clipboard-text-outline',
  '🛡': 'shield-check-outline',
  '👪': 'account-group-outline',
  '📴': 'wifi-off',
  '🔁': 'repeat',
  '💾': 'content-save-outline',
  '✨': 'auto-fix',
  '💶': 'cash',
  '🆕': 'new-box',
  '★': 'star-outline',
  '🔗': 'link-variant',
  '➕': 'plus',
  '+': 'plus',
  '🗣': 'translate',
  '⚠️': 'alert-outline',
  '⚠': 'alert-outline',
  '🥩': 'food-steak',
  '🍗': 'food-drumstick-outline',
  '🐟': 'fish',
  '🥕': 'carrot',
  '🌱': 'sprout-outline',
  '🍽️': 'silverware-fork-knife',
  '☕': 'coffee-outline',
  '🥗': 'bowl-mix-outline',
};

function splitIcon(text: string): [IconName | null, string] {
  for (const k of Object.keys(EMOJI_ICON)) if (text === k || text.startsWith(k + ' ')) return [EMOJI_ICON[k], text.slice(k.length + 1)];
  return [null, text];
}

/** Text mit führendem Emoji als Icon + Text darstellen. */
function IconLabel({ children, color, size, style }: { children: ReactNode; color: string; size: number; style?: object }) {
  const arr = Children.toArray(children);
  let icon: IconName | null = null;
  if (typeof arr[0] === 'string') {
    const [i, rest] = splitIcon(arr[0]);
    if (i) {
      icon = i;
      arr[0] = rest;
    }
  }
  const text = <Text style={[{ color, fontSize: size }, icon ? { flexShrink: 1 } : null, style]}>{arr}</Text>;
  if (!icon) return text;
  const empty = arr.length === 1 && arr[0] === '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <Icon name={icon} size={size + 2} color={color} />
      {!empty && text}
    </View>
  );
}

export const CATEGORY_STYLE: Record<Category, { emoji: string; icon: IconName; label: string; color: string; ink: string }> = {
  fleisch: { emoji: '🥩', icon: 'food-steak', label: 'Fleisch', color: '#F5DEDF', ink: '#9A4B55' },
  gefluegel: { emoji: '🍗', icon: 'food-drumstick-outline', label: 'Geflügel', color: '#F6EAD5', ink: '#8C6420' },
  fisch: { emoji: '🐟', icon: 'fish', label: 'Fisch', color: '#DAE8F5', ink: '#3F6286' },
  vegetarisch: { emoji: '🥕', icon: 'carrot', label: 'Vegetarisch', color: '#DFEFE5', ink: '#3E7A5C' },
  vegan: { emoji: '🌱', icon: 'sprout-outline', label: 'Vegan', color: '#E4F1DA', ink: '#4D7A2E' },
};

/** Übersetzter Kategoriename */
export const categoryLabel = (c: Category) => t(CATEGORY_STYLE[c]?.label ?? c);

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
      <IconLabel color={C.text} size={18} style={{ fontWeight: '700' }}>
        {children}
      </IconLabel>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return (
    <IconLabel color={C.muted} size={style?.fontSize ?? 14} style={style}>
      {children}
    </IconLabel>
  );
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
  const bg = { primary: C.primary, secondary: C.primarySoft, ghost: 'transparent', danger: C.dangerSoft }[variant];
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
        <IconLabel color={fg} size={small ? 14 : 16} style={{ fontWeight: '600' }}>
          {title}
        </IconLabel>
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
      <IconLabel color={active ? '#fff' : C.text} size={14}>
        {label}
      </IconLabel>
    </Pressable>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  const c = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.vegetarisch;
  return (
    <View style={[s.badge, { backgroundColor: c.color, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
      <Icon name={c.icon} size={14} color={c.ink} />
      <Text style={{ fontSize: 12, color: c.ink, fontWeight: '600' }}>{t(c.label)}</Text>
    </View>
  );
}

export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} hitSlop={4}>
          <MaterialCommunityIcons
            name={n <= Math.round(value) ? 'star' : 'star-outline'}
            size={size}
            color={n <= Math.round(value) ? C.star : C.starOff}
          />
        </Pressable>
      ))}
    </View>
  );
}

export function RecipeThumb({ uri, category, size = 64 }: { uri?: string | null; category?: Category; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 14 }} contentFit="cover" />;
  const c = category ? CATEGORY_STYLE[category] : null;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 14,
        backgroundColor: c?.color ?? C.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={c?.icon ?? 'silverware-fork-knife'} size={size / 2.4} color={c?.ink ?? C.primary} />
    </View>
  );
}

export function Empty({ emoji, text, action }: { emoji: string; text: string; action?: ReactNode }) {
  const icon = EMOJI_ICON[emoji];
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
      <View
        style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        {icon ? <Icon name={icon} size={40} color={C.primary} /> : <Text style={{ fontSize: 40 }}>{emoji}</Text>}
      </View>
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
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
    shadowColor: '#2B3846',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  button: { borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: C.text,
  },
  chip: { borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 7 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
});
