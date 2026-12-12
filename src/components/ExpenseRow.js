import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, useTheme } from 'react-native-paper';

import { categoryById } from '../constants/categories';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { radius, space } from '../theme/tokens';
import { formatDate } from '../utils/dates';
import { formatCents, formatMoney } from '../utils/money';
import { expenseShares } from '../utils/settle';
import MemberAvatar from './MemberAvatar';
import { shortName } from './MemberTile';

// Un gasto: categoría, qué fue, quién pagó, el monto y lo que te toca a vos.
// showDate: false en listas ya agrupadas por día.
export default function ExpenseRow({ expense, onPress, showDate = true }) {
  const theme = useTheme();
  const { user } = useAuth();
  const { members, membersById, currency } = useTrip();
  const category = categoryById(expense.category);
  const payer = membersById[expense.paidBy];
  const iPaid = expense.paidBy === user.uid;
  const myShare = expenseShares(expense, members.map((m) => m.uid || m.id))[user.uid] || 0;

  const details = [
    iPaid ? 'Pagaste vos' : `Pagó ${shortName(payer)}`,
    showDate ? formatDate(expense.date) : '',
    expense.currency ? formatMoney(expense.originalAmount, expense.currency) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${expense.description}, ${formatMoney(expense.amount, currency)}. ${details}`}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: theme.colors.surfaceVariant } : null]}
    >
      <View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}>
        <Icon source={category.icon} size={20} color={theme.colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="titleSmall" numberOfLines={1}>
          {expense.description}
        </Text>
        <View style={styles.meta}>
          <MemberAvatar member={payer} size={16} />
          <Text variant="bodySmall" numberOfLines={1} style={{ flex: 1, color: theme.colors.onSurfaceVariant }}>
            {details}
          </Text>
        </View>
      </View>
      <View style={styles.right}>
        <View style={styles.amount}>
          {expense.pending ? (
            <Icon source="cloud-upload-outline" size={14} color={theme.colors.onSurfaceVariant} />
          ) : null}
          {expense.receiptId ? <Icon source="paperclip" size={14} color={theme.colors.onSurfaceVariant} /> : null}
          <Text variant="titleSmall">{formatMoney(expense.amount, currency)}</Text>
        </View>
        <Text variant="labelSmall" style={{ color: myShare ? theme.colors.primary : theme.colors.onSurfaceVariant }}>
          {myShare ? `Tu parte ${formatCents(myShare, currency)}` : 'No participás'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  icon: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  right: { alignItems: 'flex-end', gap: 2 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
