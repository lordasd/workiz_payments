import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { api, type ApiError, type Method, type Payment, type Status } from '@/api';
import { copy } from '@/copy';
import { PRESETS, type Preset, presetRange, type Range, rangeQuery } from '@/dates';
import { money, shortDate } from '@/format';
import { RangeCalendar } from '@/range-calendar';
import { card, colors } from '@/theme';
import { Chip, ErrorMessage, PaymentRow, StatRow, STATUS_COLORS, Text } from '@/ui';

interface Report {
  items: Payment[];
  totals: { count: number; amountCents: number; byStatus: Record<Status, { count: number; amountCents: number }> };
}

const METHODS: Method[] = ['card', 'check'];
const STATUSES: Status[] = ['approved', 'pending', 'declined'];

/** 'all' for every date, a preset, or a custom range. */
type DateFilter = 'all' | Preset | Range;
const toRange = (dates: DateFilter) =>
  dates === 'all' ? null : typeof dates === 'string' ? presetRange(dates) : dates;

export default function Reports() {
  // A preset is turned into dates when loading, so "Today" stays right if the app is left open overnight.
  const [dates, setDates] = useState<DateFilter>('all');
  const [method, setMethod] = useState<Method | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const latestRequest = useRef(0);

  const range = toRange(dates);

  const load = useCallback(async () => {
    const request = ++latestRequest.current; // when filters change quickly, only the newest answer is shown
    const range = toRange(dates);
    const params: string[] = [];
    if (range) {
      const { from, to } = rangeQuery(range);
      params.push(`from=${from}`, `to=${to}`);
    }
    if (method) params.push(`method=${method}`);
    if (status) params.push(`status=${status}`);
    const query = params.join('&');

    setLoading(true);
    try {
      const result = await api<Report>(`/payments?${query}`);
      if (request === latestRequest.current) {
        setReport(result);
        setError(null);
      }
    } catch (e) {
      if (request === latestRequest.current) setError((e as ApiError).message);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [dates, method, status]);

  // Loads when the tab comes into view (e.g. after adding a payment) and whenever a filter changes.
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

  const items = report?.items ?? [];
  const byStatus = report?.totals.byStatus;
  // "Collected" leaves out declined payments, like on Home.
  const collected = byStatus ? byStatus.approved.amountCents + byStatus.pending.amountCents : 0;
  const collectedCount = byStatus ? byStatus.approved.count + byStatus.pending.count : 0;

  const header = (
    <>
      <View style={styles.card}>
        <FilterGroup label={copy.reports.date}>
          <Chip label={copy.reports.all} selected={dates === 'all'} onPress={() => setDates('all')} />
          {PRESETS.map((preset) => (
            <Chip
              key={preset}
              label={copy.reports.presets[preset]}
              selected={dates === preset}
              onPress={() => setDates(preset)}
            />
          ))}
          <Chip
            label={copy.reports.custom}
            icon="calendar-outline"
            selected={typeof dates === 'object'}
            onPress={() => setCalendarOpen(true)}
          />
        </FilterGroup>
        <Text style={styles.rangeText}>
          {range ? copy.reports.range(shortDate(range.start), shortDate(range.end)) : copy.reports.allDates}
        </Text>

        <FilterGroup label={copy.reports.method}>
          <Chip label={copy.reports.all} selected={!method} onPress={() => setMethod(null)} />
          {METHODS.map((m) => (
            <Chip key={m} label={copy.reports.methods[m]} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </FilterGroup>

        <FilterGroup label={copy.reports.status}>
          <Chip label={copy.reports.all} selected={!status} onPress={() => setStatus(null)} />
          {STATUSES.map((s) => (
            <Chip key={s} label={copy.payment.status[s]} selected={status === s} onPress={() => setStatus(s)} />
          ))}
        </FilterGroup>
      </View>

      <View style={styles.card}>
        {!byStatus ? (
          <View style={styles.center}>
            {error ? <ErrorMessage message={error} onRetry={load} /> : <ActivityIndicator color={colors.header} />}
          </View>
        ) : (
          <>
            <View style={styles.totalsHeader}>
              <Text style={styles.muted}>{copy.reports.collected}</Text>
              {loading && <ActivityIndicator size="small" color={colors.header} />}
            </View>
            <Text weight="bold" style={styles.bigAmount}>
              {money(collected)}
            </Text>
            <Text style={styles.muted}>{copy.payment.count(collectedCount)}</Text>
            {error && <Text style={styles.inlineError}>{error}</Text>}
            <View style={styles.statRows}>
              {STATUSES.map((s, i) => (
                <StatRow
                  key={s}
                  dot={STATUS_COLORS[s]}
                  label={copy.reports.statusCount(copy.payment.status[s], byStatus[s].count)}
                  value={money(byStatus[s].amountCents)}
                  last={i === STATUSES.length - 1}
                />
              ))}
            </View>
          </>
        )}
      </View>

      {items.length > 0 && (
        <Text weight="semibold" style={styles.section}>
          {copy.reports.payments}
        </Text>
      )}
    </>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        renderItem={({ item, index }) => (
          <View style={[styles.item, index === 0 && styles.firstItem, index === items.length - 1 && styles.lastItem]}>
            <PaymentRow payment={item} showDate />
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          report ? (
            <View style={[styles.card, styles.center]}>
              <Ionicons name="search-outline" size={36} color={colors.muted} />
              <Text style={styles.emptyText}>{copy.reports.empty}</Text>
            </View>
          ) : undefined
        }
        contentContainerStyle={styles.content}
        refreshing={refreshing}
        onRefresh={refresh}
      />
      {calendarOpen && (
        <RangeCalendar
          initial={range ?? presetRange('today')}
          onApply={(picked) => {
            setDates(picked);
            setCalendarOpen(false);
          }}
          onClose={() => setCalendarOpen(false)}
        />
      )}
    </View>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text weight="medium" style={styles.groupLabel}>
        {label}
      </Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingTop: 16, paddingBottom: 110 }, // room to scroll the last row above the + button
  card: { ...card, marginHorizontal: 16, marginBottom: 16 },
  group: { marginBottom: 12 },
  groupLabel: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rangeText: { color: colors.muted, fontSize: 13, marginTop: -4, marginBottom: 12 },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: 120, gap: 6 },
  totalsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: colors.muted, fontSize: 13 },
  emptyText: { color: colors.muted, textAlign: 'center' },
  bigAmount: { fontSize: 34 },
  inlineError: { color: colors.red, fontSize: 13, marginTop: 8 },
  statRows: { marginTop: 8 },
  section: { fontSize: 20, marginHorizontal: 20, marginBottom: 10 },
  item: { backgroundColor: colors.card, marginHorizontal: 16, paddingHorizontal: 16 },
  firstItem: { borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingTop: 6 },
  lastItem: { borderBottomLeftRadius: 12, borderBottomRightRadius: 12, paddingBottom: 6 },
});
