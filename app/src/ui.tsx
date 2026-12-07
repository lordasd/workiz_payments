import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text as RNText,
  TextInput,
  type TextInputProps,
  type TextProps,
  StyleSheet,
  View,
} from 'react-native';
import type { Payment, Status } from './api';
import { copy } from './copy';
import { BRAND_NAMES, money, shortDate, time } from './format';
import { colors, fonts } from './theme';

/** Largest text scale we allow: text still follows the phone's font size, up to a size the layout can take. */
export const MAX_FONT_SCALE = 1.5;

/** Text in Poppins. `weight` picks the font file, since custom fonts ignore fontWeight on Android. */
export function Text({ weight = 'regular', style, ...props }: TextProps & { weight?: keyof typeof fonts }) {
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...props}
      style={[{ fontFamily: fonts[weight], color: colors.text }, style]}
    />
  );
}

/** A labeled form field with its error message underneath. */
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text weight="medium" style={styles.label}>
        {label}
      </Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Text input in the app's style; red border when invalid; font scale capped like Text. */
export function Input({ invalid, style, ...props }: TextInputProps & { invalid?: boolean }) {
  return (
    <TextInput
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      placeholderTextColor={colors.muted}
      {...props}
      style={[styles.input, invalid && styles.inputInvalid, style]}
    />
  );
}

/** Yellow primary button, or an outlined secondary one. Shows a spinner while busy. */
export function Button({
  title,
  onPress,
  busy = false,
  disabled = false,
  secondary = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      style={[styles.button, secondary && styles.buttonSecondary, (busy || disabled) && styles.buttonDisabled]}>
      {busy ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={colors.text} />}
          <Text weight="semibold">{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** A red banner for a failed submit. With onRetry, it offers a Retry that is safe to press. */
export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.banner}>
      <Ionicons name="alert-circle" size={22} color={colors.red} />
      <View style={styles.bannerBody}>
        <Text weight="medium">{message}</Text>
        {onRetry && (
          <>
            <Text style={styles.sub}>{copy.addPayment.retryHint}</Text>
            <Pressable onPress={onRetry} hitSlop={8}>
              <Text weight="semibold" style={styles.link}>
                {copy.addPayment.retry}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const STATUS = {
  approved: colors.green,
  pending: colors.orange,
  declined: colors.red,
} satisfies Record<Status, string>;

export function StatusPill({ status }: { status: Status }) {
  return (
    <View style={[styles.pill, { backgroundColor: STATUS[status] }]}>
      <Text weight="medium" style={styles.pillText}>
        {copy.payment.status[status]}
      </Text>
    </View>
  );
}

/** "Visa •••• 4242" or "Check #1042" */
export const paymentSource = (p: Payment) =>
  p.card ? `${BRAND_NAMES[p.card.brand]} •••• ${p.card.last4}` : copy.payment.check(p.check?.checkNumber ?? '');

export function PaymentRow({ payment, showDate = false }: { payment: Payment; showDate?: boolean }) {
  const when = showDate ? `${shortDate(payment.createdAt)}, ${time(payment.createdAt)}` : time(payment.createdAt);
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Ionicons
          name={payment.method === 'card' ? 'card-outline' : 'document-text-outline'}
          size={20}
          color={colors.text}
        />
      </View>
      <View style={styles.rowText}>
        <Text weight="semibold" numberOfLines={1}>
          {payment.customerName}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {paymentSource(payment)} · {when}
        </Text>
      </View>
      <View style={styles.rowEnd}>
        <Text weight="semibold">{money(payment.amountCents)}</Text>
        <StatusPill status={payment.status} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1 },
  pillText: { color: '#fff', fontSize: 11 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: { color: colors.muted, fontSize: 13 },
  field: { marginBottom: 16 },
  label: { marginBottom: 6 },
  error: { color: colors.red, fontSize: 13, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: colors.yellow,
    borderRadius: 8,
    borderWidth: 1, // same height as the outlined secondary button
    borderColor: 'transparent',
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  banner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#FDECEB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  buttonSecondary: { backgroundColor: '#fff', borderColor: colors.header },
  inputInvalid: { borderColor: colors.red },
  buttonDisabled: { opacity: 0.5 },
  bannerBody: { flex: 1, gap: 4 },
  link: { color: colors.blue },
  rowText: { flex: 1 },
  rowEnd: { alignItems: 'flex-end', gap: 4, flexShrink: 0 },
});
