import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '@/copy';
import { money, shortDate, time } from '@/format';
import { useDraft } from '@/payment-draft';
import { card, colors } from '@/theme';
import { Button, paymentSource, StatusPill, Text } from '@/ui';

const LOOK = {
  approved: { icon: 'checkmark-circle', color: colors.green },
  declined: { icon: 'close-circle', color: colors.red },
  pending: { icon: 'time', color: colors.orange },
} as const;

/** The outcome. Done closes the flow; Home reloads as it comes back into view. */
export default function Result() {
  const { draft, update } = useDraft();
  const insets = useSafeAreaInsets();
  const payment = draft.result;

  const done = useCallback(() => router.dismissTo('/'), []);

  // Android back button: close the flow instead of returning to a form that was already sent.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => (done(), true));
      return () => sub.remove();
    }, [done]),
  );

  if (!payment) return null;
  const look = LOOK[payment.status];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
      <StatusBar style="dark" />
      <Ionicons name={look.icon} size={96} color={look.color} />
      <Text weight="bold" style={styles.title}>
        {copy.addPayment.resultTitle[payment.status]}
      </Text>
      <Text style={styles.hint}>{copy.addPayment.resultHint[payment.status]}</Text>

      <View style={[card, styles.details]}>
        <Text weight="bold" style={styles.amount}>
          {money(payment.amountCents)}
        </Text>
        <Text weight="semibold">{payment.customerName}</Text>
        <Text style={styles.muted}>{paymentSource(payment)}</Text>
        <Text style={styles.muted}>
          {shortDate(payment.createdAt)}, {time(payment.createdAt)}
        </Text>
        <StatusPill status={payment.status} />
      </View>

      <View style={styles.buttons}>
        {payment.status === 'declined' && (
          <Button
            secondary
            icon="card-outline"
            title={copy.addPayment.anotherCard}
            onPress={() => {
              update({ result: null });
              router.replace('/add-payment/card');
            }}
          />
        )}
        <Button title={copy.addPayment.done} onPress={done} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingHorizontal: 24, gap: 8 },
  title: { fontSize: 24, textAlign: 'center' },
  hint: { textAlign: 'center', color: colors.muted },
  details: { alignSelf: 'stretch', alignItems: 'center', gap: 4, marginTop: 16 },
  amount: { fontSize: 32 },
  muted: { color: colors.muted },
  buttons: { alignSelf: 'stretch', gap: 12, marginTop: 24 },
  screen: { backgroundColor: colors.bg },
});
