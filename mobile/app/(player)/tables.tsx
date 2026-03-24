import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { clubsApi } from '../../lib/api';
import { Colors, Spacing, Radius } from '../../lib/theme';

interface Table { id: string; name: string; smallBlind: number; bigBlind: number; rakePercent: string; sessions: any[]; }

export default function PlayerTablesScreen() {
  const { user } = useAuth();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = useCallback(async () => {
    if (!user?.clubId) return;
    try {
      const data = await clubsApi.getTables(user.clubId);
      setTables(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  if (loading) return (
    <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={Colors.accent} /></View></SafeAreaView>
  );

  const open = tables.filter(t => t.sessions?.length > 0);
  const closed = tables.filter(t => !t.sessions?.length);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>Mesas</Text>
        <Text style={s.sub}>{open.length} abertas agora</Text>
      </View>
      <FlatList
        data={tables}
        keyExtractor={t => t.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch(); }} tintColor={Colors.accent} />}
        renderItem={({ item }) => {
          const isOpen = item.sessions?.length > 0;
          return (
            <View style={[s.card, isOpen && s.cardOpen]}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.info}>Blinds {item.smallBlind}/{item.bigBlind} · Rake {item.rakePercent}%</Text>
              </View>
              <View style={[s.badge, isOpen ? s.badgeOpen : s.badgeClosed]}>
                <Text style={[s.badgeText, { color: isOpen ? Colors.green : Colors.textMuted }]}>
                  {isOpen ? '● Aberta' : '○ Fechada'}
                </Text>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontSize: 26, fontWeight: '800', color: Colors.text },
  sub: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  list: { padding: Spacing.md, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgCard, borderRadius: Radius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  cardOpen: { borderColor: 'rgba(16,185,129,0.3)', backgroundColor: 'rgba(16,185,129,0.06)' },
  name: { fontSize: 16, fontWeight: '700', color: Colors.text },
  info: { fontSize: 12, color: Colors.textMuted, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
  badgeOpen: { borderColor: 'rgba(16,185,129,0.3)', backgroundColor: 'rgba(16,185,129,0.1)' },
  badgeClosed: { borderColor: Colors.border },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
});
