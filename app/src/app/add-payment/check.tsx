import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { copy } from '@/copy';
import { money } from '@/format';
import { DraftSummary, useDraft, useSendPayment } from '@/payment-draft';
import { card, colors } from '@/theme';
import { Button, ErrorBanner, Text } from '@/ui';
import { checkSchema, validate } from '@/validation';

/** Check payment: scan only. The numbers read from the check are shown for review and can't be edited. */
export default function CheckPayment() {
  const { draft } = useDraft();
  const { send, busy, error, fieldErrors } = useSendPayment('check');
  const scanned = draft.check;
  const result = scanned ? validate(checkSchema, scanned) : null;
  const errors = { ...result?.errors, ...fieldErrors };

  const scan = () => router.push({ pathname: '/add-payment/scan', params: { kind: 'check' } });
  // Also used by Retry: the same check reuses the same Idempotency-Key.
  const deposit = () => result?.data && send({ method: 'check', check: result.data });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <DraftSummary />

      {!scanned ? (
        <View style={[card, styles.empty]}>
          <Ionicons name="scan-outline" size={56} color={colors.header} />
          <Text style={styles.hint}>{copy.addPayment.scanCheckHint}</Text>
          <Button icon="camera-outline" title={copy.addPayment.scanCheck} onPress={scan} />
        </View>
      ) : (
        <>
          <View style={styles.details}>
            <CheckRow
              label={copy.addPayment.routingNumber}
              value={scanned.routingNumber}
              error={errors.routingNumber}
            />
            <CheckRow
              label={copy.addPayment.accountNumber}
              value={scanned.accountNumber}
              error={errors.accountNumber}
            />
            <CheckRow label={copy.addPayment.checkNumber} value={scanned.checkNumber} error={errors.checkNumber} last />
          </View>

          {error && <ErrorBanner message={error.message} onRetry={error.canRetry ? deposit : undefined} />}
          <View style={styles.buttons}>
            <View style={styles.half}>
              <Button secondary icon="camera-outline" title={copy.addPayment.scanAgain} onPress={scan} />
            </View>
            <View style={styles.half}>
              <Button
                title={copy.addPayment.submitCheck(money(draft.amountCents))}
                onPress={deposit}
                busy={busy}
                disabled={!result?.data}
              />
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

function CheckRow({ label, value, error, last }: { label: string; value: string; error?: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text weight="semibold" style={styles.rowValue}>
          {value}
        </Text>
        {error && <Text style={styles.rowError}>{error}</Text>}
      </View>
      <Ionicons
        name={error ? 'close-circle' : 'checkmark-circle'}
        size={24}
        color={error ? colors.red : colors.green}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 28 },
  hint: { textAlign: 'center', color: colors.muted },
  buttons: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  details: { ...card, marginBottom: 16 },
  half: { flex: 1 },
  rowText: { flex: 1 },
  rowLabel: { color: colors.muted, fontSize: 13 },
  rowValue: { fontSize: 17, letterSpacing: 1 },
  rowError: { color: colors.red, fontSize: 13 },
});
