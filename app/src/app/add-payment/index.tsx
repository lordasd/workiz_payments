import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { copy } from '@/copy';
import { useDraft } from '@/payment-draft';
import { card, colors } from '@/theme';
import { Field, Input, Text } from '@/ui';
import { detailsSchema, parseAmount, validate } from '@/validation';

/** Step 1: amount and customer, then the payment type. */
export default function Details() {
  const { draft, update } = useDraft();
  const [amount, setAmount] = useState(draft.amountCents ? (draft.amountCents / 100).toFixed(2) : '');
  const [customerName, setCustomerName] = useState(draft.customerName);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const headerHeight = useHeaderHeight();

  // Accept only what can become a valid amount: digits and at most 2 decimals.
  const changeAmount = (text: string) => {
    const clean = text.replace(',', '.');
    if (/^\d{0,7}(\.\d{0,2})?$/.test(clean)) setAmount(clean);
  };

  const choose = (method: 'card' | 'check') => {
    const amountCents = parseAmount(amount);
    const { data, errors: found } = validate(detailsSchema, { amountCents: amountCents ?? 0, customerName });
    if (amountCents === null) {
      setErrors({ ...found, amountCents: amount ? copy.validation.amountFormat : copy.validation.amountRequired });
      return;
    }
    setErrors(found ?? {});
    if (!data) return;
    update({ amountCents: data.amountCents, customerName: data.customerName });
    router.push(`/add-payment/${method}`);
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Field label={copy.addPayment.amount} error={errors.amountCents}>
          <View style={styles.amountRow}>
            <Text weight="semibold" style={styles.dollar}>
              $
            </Text>
            <Input
              invalid={!!errors.amountCents}
              value={amount}
              onChangeText={changeAmount}
              placeholder="0.00"
              keyboardType="decimal-pad"
              autoFocus
              style={styles.amountInput}
            />
          </View>
        </Field>
        <Field label={copy.addPayment.customer} error={errors.customerName}>
          <Input
            invalid={!!errors.customerName}
            value={customerName}
            onChangeText={setCustomerName}
            placeholder={copy.addPayment.customerPlaceholder}
            autoCapitalize="words"
            autoComplete="name"
          />
        </Field>

        <Text weight="semibold" style={styles.choose}>
          {copy.addPayment.choose}
        </Text>
        <Option
          icon="card-outline"
          title={copy.addPayment.payByCard}
          hint={copy.addPayment.payByCardHint}
          onPress={() => choose('card')}
        />
        <Option
          icon="document-text-outline"
          title={copy.addPayment.payByCheck}
          hint={copy.addPayment.payByCheckHint}
          onPress={() => choose('check')}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Option({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: 'card-outline' | 'document-text-outline';
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.option} onPress={onPress}>
      <View style={styles.optionIcon}>
        <Ionicons name={icon} size={24} color={colors.header} />
      </View>
      <View style={styles.optionText}>
        <Text weight="semibold">{title}</Text>
        <Text style={styles.optionHint}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dollar: { fontSize: 24 },
  amountInput: { flex: 1, fontSize: 22 },
  choose: { fontSize: 17, marginTop: 8, marginBottom: 12 },
  option: { ...card, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: { flex: 1 },
  optionText: { flex: 1 },
  optionHint: { color: colors.muted, fontSize: 13 },
});
