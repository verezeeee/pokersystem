import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { clubsApi } from '../lib/api';

interface Player {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  deposit: string;
  isActive: boolean;
  createdAt: string;
}

export default function PlayersPage() {
  const { user } = useAuth();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', taxId: '' });
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');

  const fetchPlayers = () => {
    if (!user?.clubId) return;
    clubsApi.getPlayers(user.clubId).then(setPlayers).finally(() => setLoading(false));
  };

  useEffect(fetchPlayers, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await clubsApi.createPlayer(user!.clubId, form);
      setShowModal(false);
      setForm({ name: '', email: '', phone: '', taxId: '' });
      fetchPlayers();
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Erro ao cadastrar jogador');
    } finally {
      setCreating(false);
    }
  };

  const filtered = players.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) return <div className="loading"><div className="spinner" />Carregando...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Jogadores</h2>
          <p className="page-subtitle">{players.length} jogadores cadastrados</p>
        </div>
        <button id="btn-new-player" className="btn btn-primary" onClick={() => setShowModal(true)}>
          + Novo Jogador
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <input
          id="player-search"
          className="form-input"
          style={{ maxWidth: 320 }}
          placeholder="🔍 Buscar jogador..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">👤</div>
          <div className="empty-text">{search ? 'Nenhum jogador encontrado' : 'Nenhum jogador cadastrado'}</div>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Telefone</th>
                <th>Saldo</th>
                <th>Status</th>
                <th>Cadastro</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((player) => (
                <tr key={player.id}>
                  <td className="fw-600">{player.name}</td>
                  <td className="text-muted">{player.email ?? '—'}</td>
                  <td className="text-muted">{player.phone ?? '—'}</td>
                  <td>
                    <span className={Number(player.deposit) >= 0 ? 'text-green' : 'text-red'}>
                      R$ {Number(player.deposit).toFixed(2)}
                    </span>
                  </td>
                  <td>
                    {player.isActive ? (
                      <span className="badge badge-green">Ativo</span>
                    ) : (
                      <span className="badge badge-red">Inativo</span>
                    )}
                  </td>
                  <td className="text-muted fs-12">
                    {new Date(player.createdAt).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Novo Jogador</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Nome *</label>
                <input
                  id="player-name-input"
                  className="form-input"
                  placeholder="Nome completo"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">E-mail</label>
                <input
                  id="player-email-input"
                  type="email"
                  className="form-input"
                  placeholder="email@exemplo.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Telefone</label>
                  <input
                    id="player-phone-input"
                    className="form-input"
                    placeholder="(11) 99999-9999"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">CPF</label>
                  <input
                    id="player-taxid-input"
                    className="form-input"
                    placeholder="000.000.000-00"
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button id="btn-submit-player" type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Cadastrando...' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
