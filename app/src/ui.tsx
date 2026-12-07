import Ionicons from '@expo/vector-icons/Ionicons';
import { Text as RNText, type TextProps, StyleSheet, View } from 'react-native';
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
      <View style={{ flex: 1 }}>
        <Text weight="semibold" numberOfLines={1}>
          {payment.customerName}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {paymentSource(payment)} · {when}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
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
});
