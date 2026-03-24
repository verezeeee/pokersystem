import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { clubsApi, tablesApi } from '../lib/api';

interface Table {
  id: string;
  name: string;
  smallBlind: number;
  bigBlind: number;
  rakePercent: string;
  isActive: boolean;
  sessions: any[];
}

export default function TablesPage() {
  const { user } = useAuth();
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', smallBlind: 5, bigBlind: 10, rakePercent: 5, maxPlayers: 9 });
  const [creating, setCreating] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchTables = () => {
    if (!user?.clubId) return;
    clubsApi.getTables(user.clubId).then(setTables).finally(() => setLoading(false));
  };

  useEffect(fetchTables, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await clubsApi.createTable(user!.clubId, form);
      setShowModal(false);
      setForm({ name: '', smallBlind: 5, bigBlind: 10, rakePercent: 5, maxPlayers: 9 });
      fetchTables();
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Erro ao criar mesa');
    } finally {
      setCreating(false);
    }
  };

  const handleStart = async (tableId: string) => {
    setActionLoading(tableId + '-start');
    try {
      await tablesApi.start(tableId);
      fetchTables();
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Erro ao iniciar sessão');
    } finally {
      setActionLoading(null);
    }
  };

  const handleStop = async (tableId: string) => {
    if (!confirm('Encerrar sessão desta mesa?')) return;
    setActionLoading(tableId + '-stop');
    try {
      await tablesApi.stop(tableId);
      fetchTables();
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Erro ao encerrar sessão');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="loading"><div className="spinner" />Carregando...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Mesas</h2>
          <p className="page-subtitle">{tables.length} mesas cadastradas</p>
        </div>
        {['OWNER', 'MANAGER'].includes(user?.role ?? '') && (
          <button id="btn-new-table" className="btn btn-primary" onClick={() => setShowModal(true)}>
            + Nova Mesa
          </button>
        )}
      </div>

      {tables.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🃏</div>
          <div className="empty-text">Nenhuma mesa cadastrada</div>
          <div className="empty-sub">Crie sua primeira mesa para começar</div>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mesa</th>
                <th>Blinds</th>
                <th>Rake</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {tables.map((table) => {
                const hasOpenSession = table.sessions.length > 0;
                return (
                  <tr key={table.id}>
                    <td className="fw-600">{table.name}</td>
                    <td className="text-muted">
                      <span className="badge badge-amber">
                        {table.smallBlind}/{table.bigBlind}
                      </span>
                    </td>
                    <td>{table.rakePercent}%</td>
                    <td>
                      {hasOpenSession ? (
                        <span className="badge badge-green">🟢 Aberta</span>
                      ) : (
                        <span className="badge badge-red">🔴 Fechada</span>
                      )}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        {!hasOpenSession ? (
                          <button
                            id={`btn-start-${table.id}`}
                            className="btn btn-success"
                            onClick={() => handleStart(table.id)}
                            disabled={actionLoading === table.id + '-start'}
                          >
                            {actionLoading === table.id + '-start' ? '...' : '▶ Iniciar'}
                          </button>
                        ) : (
                          <button
                            id={`btn-stop-${table.id}`}
                            className="btn btn-danger"
                            onClick={() => handleStop(table.id)}
                            disabled={actionLoading === table.id + '-stop'}
                          >
                            {actionLoading === table.id + '-stop' ? '...' : '■ Encerrar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Nova Mesa</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Nome da Mesa</label>
                <input
                  id="table-name-input"
                  className="form-input"
                  placeholder="Ex: Mesa 1 - SALA VIP"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Small Blind (R$)</label>
                  <input
                    id="small-blind-input"
                    type="number"
                    className="form-input"
                    value={form.smallBlind}
                    onChange={(e) => setForm({ ...form, smallBlind: Number(e.target.value) })}
                    min={1}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Big Blind (R$)</label>
                  <input
                    id="big-blind-input"
                    type="number"
                    className="form-input"
                    value={form.bigBlind}
                    onChange={(e) => setForm({ ...form, bigBlind: Number(e.target.value) })}
                    min={1}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Rake (%)</label>
                  <input
                    id="rake-input"
                    type="number"
                    className="form-input"
                    value={form.rakePercent}
                    onChange={(e) => setForm({ ...form, rakePercent: Number(e.target.value) })}
                    min={0} max={30} step={0.5}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Max. Jogadores</label>
                  <input
                    id="max-players-input"
                    type="number"
                    className="form-input"
                    value={form.maxPlayers}
                    onChange={(e) => setForm({ ...form, maxPlayers: Number(e.target.value) })}
                    min={2} max={10}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button id="btn-submit-table" type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Criando...' : 'Criar Mesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
