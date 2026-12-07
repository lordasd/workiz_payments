import { router } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { copy } from '@/copy';
import { BRAND_NAMES, formatCardNumber, formatExpiry, money, onlyDigits } from '@/format';
import { DraftSummary, useDraft, useSendPayment } from '@/payment-draft';
import { colors } from '@/theme';
import { Button, ErrorBanner, Field, Input, Text } from '@/ui';
import { cardBrand, cardSchema, validate } from '@/validation';

/** Card payment: scan the card with the camera or type it in, then charge. */
export default function CardPayment() {
  const { draft, update } = useDraft();
  const { send, busy, error, fieldErrors: errors, setFieldErrors } = useSendPayment('card');
  const [number, setNumber] = useState(''); // digits only
  const [expiry, setExpiry] = useState(''); // digits only: MMYY
  const [cvv, setCvv] = useState('');
  const [holderName, setHolderName] = useState(draft.customerName);
  const brand = cardBrand(number);
  const amex = brand === 'amex';
  const headerHeight = useHeaderHeight();

  // A scan fills in the number and expiry; the technician checks them and adds the CVV.
  useEffect(() => {
    if (!draft.scannedCard) return;
    setNumber(draft.scannedCard.number);
    setExpiry(draft.scannedCard.expiry.replace('/', ''));
    setFieldErrors({});
    update({ scannedCard: null });
  }, [draft.scannedCard]);

  // Also used by Retry: the same details reuse the same Idempotency-Key, so it can't charge twice.
  const charge = () => {
    const { data, errors: found } = validate(cardSchema, { number, expiry: formatExpiry(expiry), cvv, holderName });
    setFieldErrors(found ?? {});
    if (data) send({ method: 'card', card: data });
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <DraftSummary />
        <Button
          secondary
          icon="camera-outline"
          title={copy.addPayment.scanCard}
          onPress={() => router.push({ pathname: '/add-payment/scan', params: { kind: 'card' } })}
        />
        <Text style={styles.or}>{copy.addPayment.orManually}</Text>

        <Field label={copy.addPayment.cardNumber} error={errors.number}>
          <View>
            <Input
              invalid={!!errors.number}
              value={formatCardNumber(number, amex)}
              onChangeText={(text) => setNumber(onlyDigits(text, amex ? 15 : 19))}
              placeholder="1234 5678 9012 3456"
              keyboardType="number-pad"
              autoComplete="cc-number"
              style={styles.numberInput}
            />
            {brand && (
              <Text weight="bold" style={styles.brand}>
                {BRAND_NAMES[brand].toUpperCase()}
              </Text>
            )}
          </View>
        </Field>

        <View style={styles.row}>
          <View style={styles.half}>
            <Field label={copy.addPayment.expiry} error={errors.expiry}>
              <Input
                invalid={!!errors.expiry}
                value={formatExpiry(expiry)}
                onChangeText={(text) => setExpiry(onlyDigits(text, 4))}
                placeholder="MM/YY"
                keyboardType="number-pad"
                autoComplete="cc-exp"
              />
            </Field>
          </View>
          <View style={styles.half}>
            <Field label={copy.addPayment.cvv} error={errors.cvv}>
              <Input
                invalid={!!errors.cvv}
                value={cvv}
                onChangeText={(text) => setCvv(onlyDigits(text, amex ? 4 : 3))}
                placeholder={amex ? '••••' : '•••'}
                keyboardType="number-pad"
                secureTextEntry
                autoComplete="cc-csc"
              />
            </Field>
          </View>
        </View>

        <Field label={copy.addPayment.holderName} error={errors.holderName}>
          <Input
            invalid={!!errors.holderName}
            value={holderName}
            onChangeText={setHolderName}
            autoCapitalize="words"
            autoComplete="cc-name"
          />
        </Field>

        {error && <ErrorBanner message={error.message} onRetry={error.canRetry ? charge : undefined} />}
        <Button title={copy.addPayment.charge(money(draft.amountCents))} onPress={charge} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  or: { textAlign: 'center', color: colors.muted, marginVertical: 16 },
  brand: { position: 'absolute', right: 14, top: 0, bottom: 0, textAlignVertical: 'center', color: colors.blue },
  row: { flexDirection: 'row', gap: 12 },
  screen: { flex: 1 },
  numberInput: { paddingRight: 110 }, // room for the brand name inside the field
  half: { flex: 1 },
});
