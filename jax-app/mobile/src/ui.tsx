import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export const colors = {
  bg: '#f6f7f9',
  card: '#fff',
  line: '#e5e7eb',
  text: '#0f172a',
  muted: '#64748b',
  blue: '#1d4ed8',
  green: '#1a7f37',
  red: '#b42318',
  warnBg: '#fef3c7',
  warnText: '#92400e',
};

export function Page({ title, onBack, children }: { title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <StatusBar style="dark" />
      {onBack && (
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={s.back}>‹ Back</Text>
        </Pressable>
      )}
      <Text style={s.title}>{title}</Text>
      {children}
    </ScrollView>
  );
}

export const Card = ({ children }: { children: ReactNode }) => <View style={s.card}>{children}</View>;

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[s.button, kind !== 'primary' && s.buttonSecondary, kind === 'danger' && s.buttonDanger, disabled && { opacity: 0.5 }]}
    >
      <Text style={[s.buttonText, kind !== 'primary' && s.buttonTextSecondary, kind === 'danger' && { color: colors.red }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Checkbox({ checked, label, onPress, disabled }: { checked: boolean; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={s.checkRow}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
    >
      <View style={[s.box, checked && s.boxOn]}>{checked && <Text style={s.tick}>✓</Text>}</View>
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 56, gap: 16, paddingBottom: 48 },
  back: { color: colors.blue, fontSize: 16, fontWeight: '600' },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.line },
  label: { fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  h: { fontSize: 17, fontWeight: '600', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  button: { marginTop: 8, backgroundColor: colors.blue, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  buttonSecondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1' },
  buttonDanger: { borderColor: '#fca5a5' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  buttonTextSecondary: { color: colors.text },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  tick: { color: '#fff', fontWeight: '800', fontSize: 16 },
  checkLabel: { flex: 1, fontSize: 15, color: colors.text },
  notice: { backgroundColor: colors.warnBg, borderRadius: 10, padding: 12, color: colors.warnText, fontWeight: '700', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
