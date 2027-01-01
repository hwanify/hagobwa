import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { appById } from '@/core/apps';
import { colors, font, MAX_WIDTH, radius } from '@/theme';

/* ---------- layout ---------- */

export function Screen({
  children,
  scroll = true,
  bg = colors.paper,
  edges = ['top', 'bottom'],
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  bg?: string;
  edges?: ('top' | 'bottom')[];
  footer?: ReactNode;
}) {
  const inner = scroll ? (
    // A screen whose content fits stays still; only one that is longer than the screen scrolls (and bounces).
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scrollContent, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={edges}>
      <View style={styles.column}>
        <View style={{ flex: 1 }}>{inner}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

/* ---------- text ---------- */

type TProps = TextProps & { style?: StyleProp<TextStyle>; children: ReactNode };

/**
 * Follows the phone's text size up to 1.3×, so large settings stay readable without breaking a screen.
 * A line breaks between words, never inside one (iOS otherwise splits Korean anywhere: "잠겨" / "요.").
 */
export function T({ style, ...rest }: TProps) {
  return <Text maxFontSizeMultiplier={1.3} lineBreakStrategyIOS="hangul-word" {...rest} style={[styles.text, style]} />;
}
export function H1(p: TProps) {
  return <T {...p} style={[styles.h1, p.style]} />;
}
export function H2(p: TProps) {
  return <T {...p} style={[styles.h2, p.style]} />;
}
export function Muted(p: TProps) {
  return <T {...p} style={[styles.muted, p.style]} />;
}
/** Numbers that change (counts, minutes, times): fixed-width digits in the normal face. */
export function Num(p: TProps) {
  return <T {...p} style={[styles.mono, p.style]} />;
}

/** The one big number on a screen with its unit set small on the baseline. */
export function BigNum({
  value,
  unit,
  size,
  color = colors.ink,
  moving,
}: {
  value: string | number;
  unit: string;
  size: number;
  color?: string;
  /** Counting up right now: fixed-width digits so it doesn't shake. */
  moving?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Math.round(size / 18) }}>
      <T
        maxFontSizeMultiplier={1}
        style={[
          { fontSize: size, lineHeight: Math.round(size * 1.12), fontWeight: '800', letterSpacing: -size / 26, color },
          moving && { fontVariant: ['tabular-nums'] },
        ]}
      >
        {value}
      </T>
      <T maxFontSizeMultiplier={1} style={{ fontSize: Math.round(size / 3), fontWeight: '700', color }}>{unit}</T>
    </View>
  );
}

/* ---------- buttons ---------- */

/** How everything tappable except a filled button answers a touch. */
const PRESSED = { opacity: 0.5 };

/** A tappable word, icon or row: dims while pressed, so a tap never feels ignored. */
export function Tap({
  onPress,
  label,
  role = 'button',
  disabled,
  hitSlop,
  style,
  children,
}: {
  onPress: () => void;
  /** For screen readers, when the content isn't text. */
  label?: string;
  role?: 'button' | 'link';
  disabled?: boolean;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      style={({ pressed }) => [style, pressed && PRESSED]}
    >
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  onDark,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'quiet' | 'ink' | 'paper' | 'ghost';
  disabled?: boolean;
  /** Work is under way: a spinner in place of the label, and no taps. */
  loading?: boolean;
  /** Sits on a dark screen (changes how a disabled button looks). */
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = !disabled || loading ? BUTTON[variant] : variant === 'ghost' ? { bg: 'transparent', fg: colors.faint } : onDark ? BUTTON_OFF.dark : BUTTON_OFF.light;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg },
        variant === 'ghost' && styles.ghost,
        pressed && (variant === 'ghost' ? PRESSED : { transform: [{ scale: 0.98 }] }),
        style,
      ]}
    >
      {/* The label keeps its place under the spinner, so the button doesn't change size. */}
      <T style={[styles.buttonText, { color: v.fg }, variant === 'ghost' && { fontSize: 15 }, loading && { opacity: 0 }]}>{label}</T>
      {loading && <ActivityIndicator color={v.fg} style={styles.buttonSpinner} />}
    </Pressable>
  );
}

/** A ghost button is this tall at every text size, so a screen can keep its place when it comes and goes. */
export const GHOST_HEIGHT = 44;

const BUTTON_OFF = {
  light: { bg: colors.dim, fg: colors.faint },
  dark: { bg: 'rgba(255,255,255,0.1)', fg: 'rgba(255,255,255,0.4)' },
};

const BUTTON = {
  primary: { bg: colors.red, fg: colors.white },
  quiet: { bg: colors.ground, fg: colors.ink },
  ink: { bg: colors.ink, fg: colors.white },
  paper: { bg: colors.paper, fg: colors.ink },
  ghost: { bg: 'transparent', fg: colors.mute },
} as const;

/** Pick one of a few. `onVideo`: sits on the camera picture. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  onVideo,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  onVideo?: boolean;
}) {
  return (
    <View style={[styles.segment, onVideo && { alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.45)' }]}>
      {options.map((o) => {
        const active = o.id === value;
        const idle = onVideo ? colors.white : colors.mute;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.id)}
            style={[styles.segmentItem, onVideo ? { paddingHorizontal: 18 } : { flex: 1 }, active && { backgroundColor: colors.white }]}
          >
            <Text maxFontSizeMultiplier={1.15} style={[styles.text, styles.segmentText, { color: active ? colors.ink : idle }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A settings-style line: label on the left, a value or control on the right. */
export function ListRow({
  label,
  right,
  onPress,
  tone = 'ink',
}: {
  label: string;
  /** Defaults to a chevron when the row opens something. */
  right?: ReactNode;
  onPress?: () => void;
  tone?: 'ink' | 'red';
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listRow, pressed && PRESSED]}
    >
      <T style={{ flex: 1, fontSize: 16, fontWeight: '600', color: colors[tone] }}>{label}</T>
      {right === undefined ? onPress && <Chevron /> : right}
    </Pressable>
  );
}

/** The system switch in the app's red. */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: colors.dim, true: colors.red }}
      ios_backgroundColor={colors.dim}
      thumbColor={colors.white}
      {...(Platform.OS === 'web' ? { activeThumbColor: colors.white } : null)}
    />
  );
}

export function Chevron() {
  return <Ionicons name="chevron-forward" size={16} color={colors.faint} />;
}

/* ---------- bits ---------- */

export function AppTile({ appId, size = 40 }: { appId: string; size?: number }) {
  const app = appById(appId);
  const toneByApp: Record<string, { bg: string; fg: string }> = {
    youtube: { bg: colors.red, fg: colors.white },
    instagram: { bg: colors.ink, fg: colors.paper },
    tiktok: { bg: '#33363C', fg: colors.paper },
    webtoon: { bg: '#6B6E75', fg: colors.paper },
    chzzk: { bg: '#A3A59E', fg: colors.ink },
    x: { bg: '#2A2C30', fg: colors.paper },
  };
  const t = toneByApp[appId] ?? { bg: colors.mute, fg: colors.paper };
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ color: t.fg, fontWeight: '900', fontSize: size * 0.38 }}>{app?.glyph ?? '?'}</T>
    </View>
  );
}

export function Ring({ ratio, size = 184, stroke = 14, children }: { ratio: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.dim} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.red}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - clamped)}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

/** The browser's way to say the same as `lineBreakStrategyIOS`. */
const KEEP_WORDS = Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as object) : null;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  scrollContent: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, flexGrow: 1 },
  footer: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8 },
  text: { color: colors.ink, fontFamily: font.family, fontSize: 15, ...KEEP_WORDS },
  h1: { fontSize: 28, fontWeight: '800', letterSpacing: -0.8, lineHeight: 36 },
  h2: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  muted: { color: colors.mute, fontSize: 15, lineHeight: 22 },
  // Numbers: the system face with fixed-width digits, so counts don't jitter as they change.
  mono: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  buttonSpinner: { position: 'absolute', alignSelf: 'center' },
  ghost: { paddingVertical: 10, minHeight: GHOST_HEIGHT },
  segment: { flexDirection: 'row', backgroundColor: colors.dim, borderRadius: 12, padding: 3 },
  segmentItem: { alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  segmentText: { fontSize: 15, fontWeight: '700' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
