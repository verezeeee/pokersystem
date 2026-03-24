import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Platform,
  Alert, Modal, TextInput, ActivityIndicator, ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import 'react-native-get-random-values';
import { v4 as uuid } from 'uuid';
import { useAuth } from '../../lib/auth';
import { clubsApi, sessionsApi } from '../../lib/api';
import { savePending, getPending, markSynced } from '../../lib/offlineDb';
import { Colors, Spacing, Radius } from '../../lib/theme';

type TxType = 'BUYIN' | 'ADDON' | 'CASHOUT';

interface Player { id: string; name: string; deposit: string; }
interface Transaction { id: string; type: string; amount: string; player: { name: string }; createdAt: string; isOffline?: boolean; }
interface OpenSession { id: string; tableId: string; table: { name: string } }

const TYPE_COLORS: Record<TxType, string> = {
  BUYIN: Colors.green,
  ADDON: Colors.amber,
  CASHOUT: Colors.red,
};
const TYPE_LABELS: Record<TxType, string> = {
  BUYIN: 'Buy-in',
  ADDON: 'Add-on',
  CASHOUT: 'Cashout',
};

export default function SessionScreen() {
  const { user } = useAuth();
  const [tables, setTables] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<OpenSession | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [showTxModal, setShowTxModal] = useState(false);
  const [txForm, setTxForm] = useState<{ playerId: string; type: TxType; amount: string }>({ playerId: '', type: 'BUYIN', amount: '' });
  const [creating, setCreating] = useState(false);
  const [online, setOnline] = useState(true);
  const [syncCount, setSyncCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Check network
  const checkOnline = useCallback(async () => {
    const s = await Network.getNetworkStateAsync();
    setOnline(!!(s.isConnected && s.isInternetReachable));
  }, []);

  const loadData = useCallback(async () => {
    if (!user?.clubId) return;
    try {
      await checkOnline();
      const tabs = await clubsApi.getTables(user.clubId);
      setTables(tabs);
      const open = tabs.find((t: any) => t.sessions?.length > 0);
      if (open) {
        const sess = { id: open.sessions[0].id, tableId: open.id, table: { name: open.name } };
        setSelectedSession(sess);
        const [txs, ps] = await Promise.all([
          sessionsApi.getTransactions(sess.id),
          clubsApi.getPlayers(user.clubId),
        ]);
        setTransactions(txs);
        setPlayers(ps);
      } else {
        setSelectedSession(null);
        setTransactions([]);
      }
      const pending = await getPending();
      setSyncCount(pending.length);
    } catch {
      Alert.alert('Erro', 'Não foi carregar sessão. Verifique conexão.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  // Sync pending offline transactions
  const syncNow = async () => {
    const pending = await getPending();
    let synced = 0;
    for (const tx of pending) {
      try {
        await sessionsApi.addTransaction(tx.sessionId, {
          playerId: tx.playerId, type: tx.type, amount: tx.amount,
          notes: tx.notes, idempotencyKey: tx.idempotencyKey,
        });
        await markSynced(tx.id);
        synced++;
      } catch {}
    }
    setSyncCount((c) => Math.max(0, c - synced));
    if (synced > 0) {
      Alert.alert('Sincronizado', `${synced} transação(ões) enviadas ao servidor.`);
      loadData();
    }
  };

  const handleAddTx = async () => {
    if (!txForm.playerId) return Alert.alert('Selecione um jogador');
    if (!txForm.amount || isNaN(Number(txForm.amount)) || Number(txForm.amount) <= 0)
      return Alert.alert('Valor inválido');

    setCreating(true);
    const idempotencyKey = uuid();
    const amount = Number(txForm.amount);

    if (!online) {
      // Save offline
      if (!selectedSession) { setCreating(false); return Alert.alert('Nenhuma sessão aberta'); }
      await savePending({
        id: uuid(), sessionId: selectedSession.id,
        playerId: txForm.playerId, type: txForm.type as any, amount,
        notes: null, idempotencyKey, createdAt: new Date().toISOString(),
      });
      const playerName = players.find(p => p.id === txForm.playerId)?.name ?? '?';
      setTransactions(prev => [{
        id: idempotencyKey, type: txForm.type,
        amount: String(amount),
        player: { name: playerName }, createdAt: new Date().toISOString(), isOffline: true,
      }, ...prev]);
      setSyncCount(c => c + 1);
      setShowTxModal(false);
      setTxForm({ playerId: '', type: 'BUYIN', amount: '' });
      setCreating(false);
      return;
    }

    try {
      const tx = await sessionsApi.addTransaction(selectedSession!.id, {
        playerId: txForm.playerId, type: txForm.type, amount, idempotencyKey,
      });
      setTransactions(prev => [tx, ...prev]);
      setShowTxModal(false);
      setTxForm({ playerId: '', type: 'BUYIN', amount: '' });
    } catch (e: any) {
      Alert.alert('Erro', e.response?.data?.message ?? 'Erro ao registrar transação');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return (
    <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={Colors.accent} /></View></SafeAreaView>
  );

  if (!selectedSession) return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}><Text style={s.headerTitle}>Sessão Ativa</Text></View>
      <View style={s.center}>
        <Text style={{ fontSize: 48 }}>🏁</Text>
        <Text style={s.emptyTitle}>Nenhuma sessão aberta</Text>
        <Text style={s.emptyText}>Vá para a aba Mesas e inicie uma sessão.</Text>
      </View>
    </SafeAreaView>
  );

  const totalIn = transactions
    .filter(t => ['BUYIN', 'ADDON'].includes(t.type))
    .reduce((s, t) => s + Number(t.amount), 0);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Sessão Ativa</Text>
          <Text style={s.headerSub}>🃏 {selectedSession.table.name}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {syncCount > 0 && (
            <TouchableOpacity style={s.syncBtn} onPress={syncNow}>
              <Text style={s.syncBtnText}>⬆ {syncCount}</Text>
            </TouchableOpacity>
          )}
          {!online && (
            <View style={s.offlineBadge}><Text style={s.offlineBadgeText}>OFFLINE</Text></View>
          )}
        </View>
      </View>

      {/* Summary Strip */}
      <View style={s.summaryRow}>
        <View style={s.summaryItem}>
          <Text style={s.summaryLabel}>Txns</Text>
          <Text style={s.summaryValue}>{transactions.length}</Text>
        </View>
        <View style={s.summaryItem}>
          <Text style={s.summaryLabel}>Total In</Text>
          <Text style={[s.summaryValue, { color: Colors.green }]}>R$ {totalIn.toFixed(0)}</Text>
        </View>
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.accent} />}
        contentContainerStyle={{ padding: Spacing.md, gap: 8 }}
        ListEmptyComponent={
          <View style={s.center}>
            <Text style={{ fontSize: 36 }}>🎯</Text>
            <Text style={s.emptyTitle}>Nenhuma transação ainda</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[s.txCard, item.isOffline && { borderStyle: 'dashed' }]}>
            <View style={[s.txTypeDot, { backgroundColor: TYPE_COLORS[item.type as TxType] ?? Colors.textMuted }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.txPlayer}>{item.player?.name}</Text>
              <Text style={s.txMeta}>
                {TYPE_LABELS[item.type as TxType] ?? item.type}
                {item.isOffline && ' · offline'}
              </Text>
            </View>
            <Text style={[s.txAmount, { color: TYPE_COLORS[item.type as TxType] ?? Colors.text }]}>
              {item.type === 'CASHOUT' ? '-' : '+'}R$ {Number(item.amount).toFixed(0)}
            </Text>
          </View>
        )}
      />

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => setShowTxModal(true)} activeOpacity={0.8}>
        <Text style={s.fabText}>+ Transação</Text>
      </TouchableOpacity>

      {/* Transaction Modal */}
      <Modal visible={showTxModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Nova Transação</Text>
              <TouchableOpacity onPress={() => { setShowTxModal(false); }}>
                <Text style={{ color: Colors.textMuted, fontSize: 20 }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Type selector */}
            <Text style={s.inputLabel}>Tipo</Text>
            <View style={s.typeRow}>
              {(['BUYIN', 'ADDON', 'CASHOUT'] as TxType[]).map(t => (
                <TouchableOpacity
                  key={t}
                  style={[s.typeBtn, txForm.type === t && { backgroundColor: TYPE_COLORS[t], borderColor: TYPE_COLORS[t] }]}
                  onPress={() => setTxForm({ ...txForm, type: t })}
                >
                  <Text style={[s.typeBtnText, txForm.type === t && { color: Colors.white }]}>{TYPE_LABELS[t]}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Player selector */}
            <Text style={[s.inputLabel, { marginTop: Spacing.md }]}>Jogador</Text>
            <ScrollView style={s.playerScroll} showsVerticalScrollIndicator={false}>
              {players.map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[s.playerOption, txForm.playerId === p.id && s.playerOptionActive]}
                  onPress={() => setTxForm({ ...txForm, playerId: p.id })}
                >
                  <Text style={[s.playerOptionText, txForm.playerId === p.id && { color: Colors.accent }]}>{p.name}</Text>
                  <Text style={s.playerDeposit}>R$ {Number(p.deposit).toFixed(0)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[s.inputLabel, { marginTop: Spacing.md }]}>Valor (R$)</Text>
            <TextInput
              style={s.input}
              placeholder="0"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              value={txForm.amount}
              onChangeText={(v) => setTxForm({ ...txForm, amount: v })}
            />

            {!online && (
              <View style={s.offlineNote}>
                <Text style={s.offlineNoteText}>📵 Modo offline — será sincronizado depois</Text>
              </View>
            )}

            <TouchableOpacity
              style={[s.submitBtn, creating && { opacity: 0.6 }]}
              onPress={handleAddTx}
              disabled={creating}
            >
              {creating
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={s.submitBtnText}>Registrar {TYPE_LABELS[txForm.type]}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.text },
  headerSub: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  syncBtn: { backgroundColor: Colors.amber, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.full },
  syncBtnText: { color: '#000', fontWeight: '700', fontSize: 12 },
  offlineBadge: { backgroundColor: 'rgba(239,68,68,0.2)', borderWidth: 1, borderColor: Colors.red, paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.full },
  offlineBadgeText: { color: Colors.red, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  summaryRow: { flexDirection: 'row', marginHorizontal: Spacing.md, marginBottom: Spacing.sm, backgroundColor: Colors.bgCard, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
  summaryItem: { flex: 1, alignItems: 'center', padding: Spacing.md },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryValue: { fontSize: 22, fontWeight: '700', color: Colors.text, marginTop: 2 },
  txCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgCard, borderRadius: Radius.sm, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, gap: 10 },
  txTypeDot: { width: 8, height: 8, borderRadius: 4 },
  txPlayer: { fontSize: 15, fontWeight: '600', color: Colors.text },
  txMeta: { fontSize: 12, color: Colors.textMuted, marginTop: 2, textTransform: 'uppercase' },
  txAmount: { fontSize: 16, fontWeight: '700' },
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: Colors.accent, borderRadius: Radius.full, paddingHorizontal: 20, paddingVertical: 14, elevation: 8, ...(Platform.OS === 'web' ? { boxShadow: `0 4px 12px ${Colors.accent}88` } : { shadowColor: Colors.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 12 }) },
  fabText: { color: Colors.white, fontWeight: '800', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modal: { backgroundColor: Colors.bgCard, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.lg, paddingBottom: 36 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.text },
  inputLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: Spacing.xs },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: { flex: 1, padding: 10, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  typeBtnText: { fontWeight: '700', fontSize: 13, color: Colors.textSec },
  playerScroll: { maxHeight: 160, marginBottom: Spacing.sm },
  playerOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: Radius.sm, marginBottom: 4 },
  playerOptionActive: { backgroundColor: Colors.accentGlow, borderWidth: 1, borderColor: Colors.accent },
  playerOptionText: { fontSize: 15, color: Colors.text, fontWeight: '500' },
  playerDeposit: { fontSize: 12, color: Colors.textMuted },
  input: { backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, padding: Spacing.md, color: Colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  offlineNote: { backgroundColor: 'rgba(245,158,11,0.1)', borderRadius: Radius.sm, padding: Spacing.sm, marginTop: Spacing.sm, alignItems: 'center' },
  offlineNoteText: { color: Colors.amber, fontSize: 13, fontWeight: '500' },
  submitBtn: { backgroundColor: Colors.accent, borderRadius: Radius.sm, padding: 14, alignItems: 'center', marginTop: Spacing.md },
  submitBtnText: { color: Colors.white, fontWeight: '700', fontSize: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: Colors.textSec, marginTop: 8 },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 4, textAlign: 'center' },
});
