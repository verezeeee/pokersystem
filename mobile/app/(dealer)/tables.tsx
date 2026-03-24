import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl, Alert, Modal,
  TextInput, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { clubsApi, tablesApi } from '../../lib/api';
import { Colors, Spacing, Radius } from '../../lib/theme';

interface Table {
  id: string;
  name: string;
  smallBlind: number;
  bigBlind: number;
  rakePercent: string;
  isActive: boolean;
  sessions: Array<{ id: string; status: string }>;
}

export default function TablesScreen() {
  const { user } = useAuth();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionFor, setActionFor] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', smallBlind: '5', bigBlind: '10', rakePercent: '5', maxPlayers: '9' });
  const [creating, setCreating] = useState(false);

  const fetchTables = useCallback(async () => {
    if (!user?.clubId) return;
    try {
      const data = await clubsApi.getTables(user.clubId);
      setTables(data);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar as mesas.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { fetchTables(); }, [fetchTables]);

  const handleStart = async (tableId: string) => {
    setActionFor(tableId);
    try {
      await tablesApi.start(tableId);
      await fetchTables();
    } catch (e: any) {
      Alert.alert('Erro', e.response?.data?.message ?? 'Erro ao iniciar sessão');
    } finally {
      setActionFor(null);
    }
  };

  const handleStop = (tableId: string) => {
    Alert.alert('Encerrar Sessão', 'Deseja realmente encerrar esta sessão?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Encerrar', style: 'destructive', onPress: async () => {
          setActionFor(tableId);
          try {
            const result = await tablesApi.stop(tableId);
            await fetchTables();
            const s = result.summary;
            Alert.alert(
              'Sessão Encerrada ✅',
              `Buy-ins: R$ ${s?.totalBuyins?.toFixed(2) ?? '0.00'}\nCashouts: R$ ${s?.totalCashouts?.toFixed(2) ?? '0.00'}\nRake: R$ ${s?.totalRake?.toFixed(2) ?? '0.00'}`,
            );
          } catch (e: any) {
            Alert.alert('Erro', e.response?.data?.message ?? 'Erro ao encerrar sessão');
          } finally {
            setActionFor(null);
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    if (!form.name.trim()) return Alert.alert('Nome obrigatório');
    setCreating(true);
    try {
      await clubsApi.createTable(user!.clubId, {
        name: form.name.trim(),
        smallBlind: Number(form.smallBlind),
        bigBlind: Number(form.bigBlind),
        rakePercent: Number(form.rakePercent),
        maxPlayers: Number(form.maxPlayers),
      });
      setShowCreate(false);
      setForm({ name: '', smallBlind: '5', bigBlind: '10', rakePercent: '5', maxPlayers: '9' });
      fetchTables();
    } catch (e: any) {
      Alert.alert('Erro', e.response?.data?.message ?? 'Erro ao criar mesa');
    } finally {
      setCreating(false);
    }
  };

  const renderTable = ({ item }: { item: Table }) => {
    const openSession = item.sessions[0];
    const isOpen = !!openSession;
    const isActing = actionFor === item.id;

    return (
      <View style={s.tableCard}>
        <View style={s.tableHeader}>
          <View>
            <Text style={s.tableName}>{item.name}</Text>
            <Text style={s.tableInfo}>
              Blinds: {item.smallBlind}/{item.bigBlind} · Rake: {item.rakePercent}%
            </Text>
          </View>
          <View style={[s.badge, isOpen ? s.badgeOpen : s.badgeClosed]}>
            <Text style={[s.badgeText, { color: isOpen ? Colors.green : Colors.red }]}>
              {isOpen ? '● Aberta' : '● Fechada'}
            </Text>
          </View>
        </View>

        {isActing ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: Spacing.sm }} />
        ) : (
          <TouchableOpacity
            style={[s.actionBtn, isOpen ? s.actionBtnStop : s.actionBtnStart]}
            onPress={() => isOpen ? handleStop(item.id) : handleStart(item.id)}
            activeOpacity={0.8}
          >
            <Text style={s.actionBtnText}>
              {isOpen ? '■ Encerrar Sessão' : '▶ Iniciar Sessão'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}><ActivityIndicator size="large" color={Colors.accent} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Mesas</Text>
          <Text style={s.headerSub}>{tables.filter(t => t.sessions.length > 0).length} ativas · {tables.length} total</Text>
        </View>
        {['OWNER', 'MANAGER'].includes(user?.role ?? '') && (
          <TouchableOpacity style={s.addBtn} onPress={() => setShowCreate(true)}>
            <Text style={s.addBtnText}>+ Nova</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={tables}
        renderItem={renderTable}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchTables(); }} tintColor={Colors.accent} />
        }
        ListEmptyComponent={
          <View style={s.center}>
            <Text style={{ fontSize: 40 }}>🃏</Text>
            <Text style={s.emptyText}>Nenhuma mesa cadastrada</Text>
          </View>
        }
      />

      {/* Create Modal */}
      <Modal visible={showCreate} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Nova Mesa</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}>
                <Text style={{ color: Colors.textMuted, fontSize: 20 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { label: 'Nome da Mesa', key: 'name', placeholder: 'Ex: Mesa VIP', keyboard: 'default' },
                { label: 'Small Blind (R$)', key: 'smallBlind', placeholder: '5', keyboard: 'numeric' },
                { label: 'Big Blind (R$)', key: 'bigBlind', placeholder: '10', keyboard: 'numeric' },
                { label: 'Rake (%)', key: 'rakePercent', placeholder: '5', keyboard: 'decimal-pad' },
                { label: 'Max. Jogadores', key: 'maxPlayers', placeholder: '9', keyboard: 'numeric' },
              ].map((field) => (
                <View key={field.key} style={s.inputGroup}>
                  <Text style={s.inputLabel}>{field.label}</Text>
                  <TextInput
                    style={s.input}
                    placeholder={field.placeholder}
                    placeholderTextColor={Colors.textMuted}
                    value={(form as any)[field.key]}
                    onChangeText={(v) => setForm({ ...form, [field.key]: v })}
                    keyboardType={field.keyboard as any}
                  />
                </View>
              ))}
              <TouchableOpacity
                style={[s.actionBtn, s.actionBtnStart, creating && { opacity: 0.6 }]}
                onPress={handleCreate}
                disabled={creating}
              >
                {creating
                  ? <ActivityIndicator color={Colors.white} />
                  : <Text style={s.actionBtnText}>Criar Mesa</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.text },
  headerSub: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  addBtn: { backgroundColor: Colors.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full },
  addBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  list: { padding: Spacing.md, gap: 12 },
  tableCard: { backgroundColor: Colors.bgCard, borderRadius: Radius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.sm },
  tableName: { fontSize: 17, fontWeight: '700', color: Colors.text },
  tableInfo: { fontSize: 12, color: Colors.textMuted, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
  badgeOpen: { backgroundColor: 'rgba(16,185,129,0.1)', borderColor: 'rgba(16,185,129,0.3)' },
  badgeClosed: { backgroundColor: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.3)' },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  actionBtn: { borderRadius: Radius.sm, padding: 12, alignItems: 'center', marginTop: Spacing.sm },
  actionBtnStart: { backgroundColor: Colors.accent },
  actionBtnStop: { backgroundColor: 'rgba(239,68,68,0.15)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)' },
  actionBtnText: { fontWeight: '700', fontSize: 15, color: Colors.white },
  emptyText: { color: Colors.textMuted, fontSize: 15, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modal: { backgroundColor: Colors.bgCard, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.lg, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.text },
  inputGroup: { marginBottom: Spacing.md },
  inputLabel: { fontSize: 12, fontWeight: '600', color: Colors.textSec, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.xs },
  input: { backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, padding: Spacing.md, color: Colors.text, fontSize: 15 },
});
