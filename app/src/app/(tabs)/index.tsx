import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { api, ApiError, type Stats } from '@/api';
import { useAuth } from '@/auth';
import { copy } from '@/copy';
import { money, time, timeZone, weekday } from '@/format';
import { card, colors } from '@/theme';
import { PaymentRow, Text } from '@/ui';

export default function Home() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStats(await api<Stats>(`/payments/stats?tz=${encodeURIComponent(timeZone)}`));
      setUpdatedAt(new Date().toISOString());
      setError(null);
    } catch (e) {
      setError((e as ApiError).message);
    }
  }, []);

  // Reload every time Home comes into view, e.g. right after adding a payment.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const name = user ? user.email.split('@')[0].replace(/^./, (c) => c.toUpperCase()) : '';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <View style={styles.band}>
        <Text style={styles.greeting}>
          {copy.home.greetingBefore}
          <Text weight="bold" style={styles.greeting}>
            {name}
          </Text>
          {copy.home.greetingAfter}
        </Text>
      </View>

      {!stats ? (
        <View style={[styles.card, styles.overlap, styles.center]}>
          {error ? <ErrorMessage message={error} onRetry={load} /> : <ActivityIndicator color={colors.header} />}
        </View>
      ) : (
        <>
          <View style={[styles.card, styles.overlap]}>
            <View style={styles.cardHeader}>
              <Text weight="semibold" style={styles.cardTitle}>
                {copy.home.today}
              </Text>
              <Pressable onPress={refresh} style={styles.updated} hitSlop={8}>
                <Text style={styles.muted} numberOfLines={1}>
                  {copy.home.updated(updatedAt ? time(updatedAt) : '')}
                </Text>
                <Ionicons name="refresh" size={16} color={colors.muted} />
              </Pressable>
            </View>
            <Text style={styles.muted}>{copy.home.collected}</Text>
            <Text weight="bold" style={styles.bigAmount}>
              {money(stats.today.amountCents)}
            </Text>
            <Text style={styles.muted}>{copy.home.payments(stats.today.count)}</Text>
            {error && <Text style={styles.inlineError}>{error}</Text>}
          </View>

          <Text weight="semibold" style={styles.section}>
            {copy.home.last7Days}
          </Text>
          <View style={styles.card}>
            <WeekChart days={stats.last7Days} />
          </View>

          <Text weight="semibold" style={styles.section}>
            {copy.home.dashboard}
          </Text>
          <View style={styles.card}>
            <DashboardRow
              dot={colors.green}
              label={copy.home.collectedThisWeek}
              value={money(stats.week.amountCents)}
            />
            <DashboardRow dot={colors.blue} label={copy.home.cards} value={money(stats.byMethod.card)} />
            <DashboardRow dot={colors.orange} label={copy.home.checks} value={money(stats.byMethod.check)} />
            <DashboardRow
              dot={colors.purple}
              label={copy.home.successRate}
              value={stats.successRate === null ? '-' : `${Math.round(stats.successRate * 100)}%`}
            />
            <DashboardRow
              dot={colors.yellow}
              label={copy.home.averagePayment}
              value={money(stats.avgTicketCents)}
              last
            />
          </View>

          <Text weight="semibold" style={styles.section}>
            {copy.home.latestPayments}
          </Text>
          <View style={styles.card}>
            {stats.latest.length ? (
              stats.latest.map((p) => <PaymentRow key={p.id} payment={p} showDate />)
            ) : (
              <View style={styles.center}>
                <Ionicons name="wallet-outline" size={40} color={colors.muted} />
                <Text style={styles.empty}>{copy.home.noPayments}</Text>
                <Pressable onPress={() => router.push('/add-payment')}>
                  <Text style={styles.link}>{copy.home.addPayment}</Text>
                </Pressable>
              </View>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

/** Seven bars made of plain Views; tap a bar to see that day's total. Today is yellow. */
function WeekChart({ days }: { days: Stats['last7Days'] }) {
  const [selected, setSelected] = useState(days.length - 1);
  const max = Math.max(...days.map((d) => d.amountCents), 1);
  const day = days[selected];

  return (
    <View>
      <Text style={styles.muted}>
        {selected === days.length - 1 ? copy.home.today : weekday(day.date)}:{' '}
        <Text weight="semibold">{money(day.amountCents)}</Text>
      </Text>
      <View style={styles.bars}>
        {days.map((d, i) => (
          <Pressable key={d.date} style={styles.barColumn} onPress={() => setSelected(i)}>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  {
                    height: `${Math.max((d.amountCents / max) * 100, 2)}%`,
                    backgroundColor: i === days.length - 1 ? colors.yellow : colors.barIdle,
                    opacity: i === selected ? 1 : 0.75,
                  },
                ]}
              />
            </View>
            <Text weight={i === selected ? 'semibold' : 'regular'} style={styles.barLabel} numberOfLines={1}>
              {weekday(d.date)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DashboardRow({ dot, label, value, last }: { dot: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text weight="semibold" style={styles.rowValue}>
        {value}
      </Text>
    </View>
  );
}

function ErrorMessage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} style={styles.retry}>
        <Text weight="semibold" style={styles.link}>
          {copy.common.tryAgain}
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  band: { backgroundColor: colors.header, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 56 },
  greeting: { color: '#fff', fontSize: 17 },
  card: { ...card, marginHorizontal: 16 },
  overlap: { marginTop: -40 },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: 120, gap: 4 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 8,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 18 },
  updated: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, marginLeft: 8 },
  muted: { color: colors.muted, fontSize: 13 },
  bigAmount: { fontSize: 34 },
  inlineError: { color: colors.red, fontSize: 13, marginTop: 8 },
  section: { fontSize: 20, marginHorizontal: 20, marginTop: 24, marginBottom: 10 },
  bars: { flexDirection: 'row', height: 140, marginTop: 12, gap: 8 },
  barColumn: { flex: 1, alignItems: 'center' },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 6 },
  barLabel: { fontSize: 11, marginTop: 6, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 10 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  dot: { width: 10, height: 10, borderRadius: 5 },
  content: { paddingBottom: 110 }, // room to scroll the last row above the + button
  empty: { marginTop: 8 },
  link: { color: colors.blue },
  rowLabel: { flex: 1 },
  rowValue: { flexShrink: 0 },
  errorText: { textAlign: 'center' },
  retry: { marginTop: 8 },
});
