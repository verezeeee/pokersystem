import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { clubsApi } from '../../lib/api';
import { Colors, Spacing, Radius } from '../../lib/theme';

interface Player { id: string; name: string; email?: string; phone?: string; deposit: string; isActive: boolean; }

export default function PlayersScreen() {
  const { user } = useAuth();
  const [players, setPlayers] = useState<Player[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', taxId: '' });
  const [creating, setCreating] = useState(false);

  const fetchPlayers = useCallback(async () => {
    if (!user?.clubId) return;
    try {
      const data = await clubsApi.getPlayers(user.clubId);
      setPlayers(data);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar jogadores.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { fetchPlayers(); }, [fetchPlayers]);

  const filtered = players.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.email ?? '').toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreate = async () => {
    if (!form.name.trim()) return Alert.alert('Nome obrigatório');
    setCreating(true);
    try {
      await clubsApi.createPlayer(user!.clubId, { ...form });
      setShowCreate(false);
      setForm({ name: '', email: '', phone: '', taxId: '' });
      fetchPlayers();
    } catch (e: any) {
      Alert.alert('Erro', e.response?.data?.message ?? 'Não foi possível cadastrar jogador');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return (
    <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color={Colors.accent} /></View></SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Jogadores</Text>
          <Text style={s.headerSub}>{players.length} cadastrados</Text>
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => setShowCreate(true)}>
          <Text style={s.addBtnText}>+ Novo</Text>
        </TouchableOpacity>
      </View>

      <View style={s.searchBox}>
        <TextInput
          style={s.searchInput}
          placeholder="🔍 Buscar jogador..."
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPlayers(); }} tintColor={Colors.accent} />}
        ListEmptyComponent={
          <View style={s.center}>
            <Text style={{ fontSize: 40 }}>👥</Text>
            <Text style={s.emptyText}>{search ? 'Nenhum resultado' : 'Nenhum jogador cadastrado'}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.playerCard}>
            <View style={s.playerAvatar}>
              <Text style={s.playerAvatarText}>{item.name[0].toUpperCase()}</Text>
            </View>
            <View style={s.playerInfo}>
              <Text style={s.playerName}>{item.name}</Text>
              <Text style={s.playerMeta}>{item.email ?? item.phone ?? 'Sem contato'}</Text>
            </View>
            <View style={s.playerRight}>
              <Text style={[s.playerBalance, { color: Number(item.deposit) >= 0 ? Colors.green : Colors.red }]}>
                R$ {Number(item.deposit).toFixed(0)}
              </Text>
              <View style={[s.statusDot, { backgroundColor: item.isActive ? Colors.green : Colors.red }]} />
            </View>
          </View>
        )}
      />

      <Modal visible={showCreate} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Novo Jogador</Text>
              <TouchableOpacity onPress={() => setShowCreate(false)}>
                <Text style={{ color: Colors.textMuted, fontSize: 20 }}>✕</Text>
              </TouchableOpacity>
            </View>
            {[
              { label: 'Nome *', key: 'name', placeholder: 'Nome completo', keyboard: 'default' },
              { label: 'E-mail', key: 'email', placeholder: 'email@exemplo.com', keyboard: 'email-address' },
              { label: 'Telefone', key: 'phone', placeholder: '(11) 99999-9999', keyboard: 'phone-pad' },
              { label: 'CPF', key: 'taxId', placeholder: '000.000.000-00', keyboard: 'numeric' },
            ].map(f => (
              <View key={f.key} style={s.inputGroup}>
                <Text style={s.inputLabel}>{f.label}</Text>
                <TextInput
                  style={s.input}
                  placeholder={f.placeholder}
                  placeholderTextColor={Colors.textMuted}
                  value={(form as any)[f.key]}
                  onChangeText={(v) => setForm({ ...form, [f.key]: v })}
                  keyboardType={f.keyboard as any}
                  autoCapitalize={f.key === 'name' ? 'words' : 'none'}
                />
              </View>
            ))}
            <TouchableOpacity
              style={[s.submitBtn, creating && { opacity: 0.6 }]}
              onPress={handleCreate}
              disabled={creating}
            >
              {creating
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={s.submitBtnText}>Cadastrar Jogador</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.text },
  headerSub: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  addBtn: { backgroundColor: Colors.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full },
  addBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  searchBox: { marginHorizontal: Spacing.md, marginBottom: Spacing.sm },
  searchInput: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, padding: Spacing.md, color: Colors.text, fontSize: 14 },
  list: { padding: Spacing.md, gap: 8 },
  playerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bgCard, borderRadius: Radius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, gap: 12 },
  playerAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.accentGlow, borderWidth: 1, borderColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  playerAvatarText: { color: Colors.accent, fontSize: 16, fontWeight: '800' },
  playerInfo: { flex: 1 },
  playerName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  playerMeta: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  playerRight: { alignItems: 'flex-end', gap: 4 },
  playerBalance: { fontSize: 15, fontWeight: '700' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  emptyText: { color: Colors.textMuted, fontSize: 15, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modal: { backgroundColor: Colors.bgCard, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: Spacing.lg, paddingBottom: 36 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Colors.text },
  inputGroup: { marginBottom: Spacing.md },
  inputLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.xs },
  input: { backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, padding: Spacing.md, color: Colors.text, fontSize: 15 },
  submitBtn: { backgroundColor: Colors.accent, borderRadius: Radius.sm, padding: 14, alignItems: 'center', marginTop: Spacing.sm },
  submitBtnText: { color: Colors.white, fontWeight: '700', fontSize: 16 },
});
