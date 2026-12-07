import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { copy } from './copy';
import { monthGrid, type Range, sameDay, startOfDay } from './dates';
import { monthLabel, shortDate } from './format';
import { card, colors } from './theme';
import { Button, Text } from './ui';

/** Day numbers grow less than other text, so a week still fits across the screen. */
const DAY_FONT_SCALE = 1.3;

/** A popup to pick a range of days: tap the first day, then the last. Future days can't be picked. */
export function RangeCalendar({
  initial,
  onApply,
  onClose,
}: {
  initial: Range;
  onApply: (range: Range) => void;
  onClose: () => void;
}) {
  const today = startOfDay(new Date());
  const [shown, setShown] = useState({ year: initial.end.getFullYear(), month: initial.end.getMonth() });
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState<Date | null>(initial.end); // null while waiting for the last day
  const lastDay = end ?? start;
  const atThisMonth = shown.year === today.getFullYear() && shown.month === today.getMonth();

  const pick = (day: Date) => {
    if (!end && day >= start) {
      setEnd(day);
    } else {
      setStart(day);
      setEnd(null);
    }
  };

  const moveMonth = (by: number) =>
    setShown(({ year, month }) => {
      const first = new Date(year, month + by, 1);
      return { year: first.getFullYear(), month: first.getMonth() };
    });

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Catches taps inside the card, so only taps on the dark backdrop close it. */}
        <View style={styles.card} onStartShouldSetResponder={() => true}>
          <View style={styles.header}>
            <Pressable onPress={() => moveMonth(-1)} hitSlop={12} accessibilityLabel={copy.reports.previousMonth}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Pressable>
            <Text weight="semibold" style={styles.month}>
              {monthLabel(shown.year, shown.month)}
            </Text>
            <Pressable
              onPress={() => moveMonth(1)}
              disabled={atThisMonth}
              hitSlop={12}
              accessibilityLabel={copy.reports.nextMonth}
              style={atThisMonth && styles.disabled}>
              <Ionicons name="chevron-forward" size={24} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.week}>
            {copy.reports.weekdays.map((name, i) => (
              <Text key={i} maxFontSizeMultiplier={DAY_FONT_SCALE} style={styles.weekday}>
                {name}
              </Text>
            ))}
          </View>

          {monthGrid(shown.year, shown.month).map((week, w) => (
            <View key={w} style={styles.week}>
              {week.map((day, i) => {
                if (!day) return <View key={i} style={styles.cell} />;
                const future = day > today;
                const edge = sameDay(day, start) || (end !== null && sameDay(day, end));
                const inside = day > start && day < lastDay;
                return (
                  <Pressable
                    key={i}
                    onPress={() => pick(day)}
                    disabled={future}
                    accessibilityLabel={shortDate(day)}
                    accessibilityState={{ selected: edge, disabled: future }}
                    style={[styles.cell, inside && styles.inside, edge && styles.edge]}>
                    <Text
                      maxFontSizeMultiplier={DAY_FONT_SCALE}
                      weight={edge || sameDay(day, today) ? 'semibold' : 'regular'}
                      style={[edge && styles.edgeText, future && styles.futureText]}>
                      {day.getDate()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <Text style={styles.hint}>
            {end ? copy.reports.range(shortDate(start), shortDate(end)) : copy.reports.pickEnd}
          </Text>
          <View style={styles.buttons}>
            <View style={styles.half}>
              <Button secondary title={copy.common.cancel} onPress={onClose} />
            </View>
            <View style={styles.half}>
              <Button title={copy.reports.apply} onPress={() => onApply({ start, end: lastDay })} />
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.4)', justifyContent: 'center', padding: 16 },
  card: { ...card },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { fontSize: 17, flexShrink: 1, textAlign: 'center' },
  disabled: { opacity: 0.3 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 12, marginVertical: 6 },
  cell: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  inside: { backgroundColor: '#E3EEFB' }, // light blue between the first and last day
  edge: { backgroundColor: colors.blue, borderRadius: 20 },
  edgeText: { color: '#fff' },
  futureText: { color: colors.border },
  hint: { textAlign: 'center', color: colors.muted, marginVertical: 12 },
  buttons: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
