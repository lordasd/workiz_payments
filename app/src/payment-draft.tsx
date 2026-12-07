import { createContext, type ReactNode, useContext, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { api, type ApiError, type Payment } from './api';
import { copy } from './copy';
import { money } from './format';
import { colors } from './theme';
import { Text } from './ui';
import type { CardInput, CheckInput } from './validation';

/** What the Add Payment steps share. It lives while the flow is open and is thrown away when it closes. */
interface Draft {
  amountCents: number;
  customerName: string;
  scannedCard: Pick<CardInput, 'number' | 'expiry'> | null; // set by the camera, read by the card form
  check: CheckInput | null; // set by the camera
  result: Payment | null;
}

type Body = { method: 'card'; card: CardInput } | { method: 'check'; check: CheckInput };

const DraftContext = createContext<{
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  submit: (body: Body) => Promise<Payment>;
} | null>(null);

/** A random key per payment attempt (doesn't need to be secret, only unique). */
const newIdempotencyKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>({
    amountCents: 0,
    customerName: '',
    scannedCard: null,
    check: null,
    result: null,
  });
  const attempt = useRef<{ key: string; body: string } | null>(null);

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  /**
   * Sends the payment. Retrying the exact same payment reuses its Idempotency-Key, so the server
   * returns the original instead of charging twice. Changed details get a new key.
   */
  const submit = async (body: Body) => {
    const payload = { amountCents: draft.amountCents, customerName: draft.customerName, ...body };
    const json = JSON.stringify(payload);
    if (attempt.current?.body !== json) attempt.current = { key: newIdempotencyKey(), body: json };

    const payment = await api<Payment>('/payments', {
      method: 'POST',
      body: payload,
      headers: { 'Idempotency-Key': attempt.current.key },
    });
    attempt.current = null; // finished: the next payment (e.g. another card) gets a new key
    update({ result: payment });
    return payment;
  };

  return <DraftContext.Provider value={{ draft, update, submit }}>{children}</DraftContext.Provider>;
}

export function useDraft() {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useDraft must be used inside DraftProvider');
  return context;
}

/**
 * Sends the payment from the card or check screen. On success, shows the result. Server field errors
 * ("card.number") come back as "number" for the form; other failures can be retried with the same key.
 */
export function useSendPayment(method: 'card' | 'check') {
  const { submit } = useDraft();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; canRetry: boolean } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const send = async (body: Body) => {
    setBusy(true);
    setError(null);
    try {
      await submit(body);
      router.replace('/add-payment/result');
    } catch (e) {
      const { message, fieldErrors: serverErrors } = e as ApiError;
      const invalid = Object.keys(serverErrors).length > 0;
      setFieldErrors(
        Object.fromEntries(Object.entries(serverErrors).map(([k, v]) => [k.replace(`${method}.`, ''), v])),
      );
      setError(invalid ? { message: copy.addPayment.fixErrors, canRetry: false } : { message, canRetry: true });
    } finally {
      setBusy(false);
    }
  };

  return { send, busy, error, fieldErrors, setFieldErrors };
}

/** "$125.00 · Jane Smith" at the top of the card and check screens. */
export function DraftSummary() {
  const { draft } = useDraft();
  return (
    <View style={styles.summary}>
      <Text weight="bold" style={styles.amount}>
        {money(draft.amountCents)}
      </Text>
      <Text style={styles.customer} numberOfLines={1}>
        {draft.customerName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 16 },
  amount: { fontSize: 24 },
  customer: { color: colors.muted, flexShrink: 1 },
});
