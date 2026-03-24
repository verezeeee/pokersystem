import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { clubsApi, reportsApi } from '../lib/api';

interface Stats {
  tables: any[];
  players: any[];
  sessions: any[];
  rake: any;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>({ tables: [], players: [], sessions: [], rake: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.clubId) return;
    Promise.all([
      clubsApi.getTables(user.clubId),
      clubsApi.getPlayers(user.clubId),
      reportsApi.sessions(),
    ])
      .then(([tables, players, sessions]) => {
        setStats({ tables, players, sessions, rake: null });
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return (
    <div className="loading"><div className="spinner" /> Carregando...</div>
  );

  const openSessions = stats.sessions.filter((s: any) => s.status === 'OPEN');
  const closedSessions = stats.sessions.filter((s: any) => s.status === 'CLOSED');
  const totalRake = closedSessions.reduce((sum: number, s: any) => sum + (s.rakePot ? Number(s.rakePot.totalRake) : 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Bem-vindo, {user?.name?.split(' ')[0]}! 👋</h2>
          <p className="page-subtitle">Visão geral do clube em tempo real</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Mesas Ativas</div>
          <div className="stat-value">{stats.tables.filter((t: any) => t.isActive).length}</div>
          <div className="stat-sub">{openSessions.length} com sessão aberta</div>
          <div className="stat-icon">🃏</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Jogadores</div>
          <div className="stat-value">{stats.players.length}</div>
          <div className="stat-sub">cadastrados no clube</div>
          <div className="stat-icon">👤</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Sessões Totais</div>
          <div className="stat-value">{stats.sessions.length}</div>
          <div className="stat-sub">{closedSessions.length} encerradas</div>
          <div className="stat-icon">📋</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Rake</div>
          <div className="stat-value">
            R$ {totalRake.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="stat-sub">acumulado todas as sessões</div>
          <div className="stat-icon">💰</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Sessões Ativas</div>
          {openSessions.length === 0 ? (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <div className="empty-icon">🏁</div>
              <div className="empty-text">Nenhuma sessão aberta</div>
            </div>
          ) : (
            <table className="data-table" style={{ marginTop: 12 }}>
              <thead>
                <tr><th>Mesa</th><th>Início</th><th>Transações</th></tr>
              </thead>
              <tbody>
                {openSessions.map((s: any) => (
                  <tr key={s.id}>
                    <td className="fw-600">{s.table?.name}</td>
                    <td>{new Date(s.startTime).toLocaleTimeString('pt-BR')}</td>
                    <td><span className="badge badge-blue">{s._count?.transactions ?? 0}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-title">Últimas Sessões Encerradas</div>
          {closedSessions.length === 0 ? (
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <div className="empty-icon">📂</div>
              <div className="empty-text">Nenhuma sessão encerrada ainda</div>
            </div>
          ) : (
            <table className="data-table" style={{ marginTop: 12 }}>
              <thead>
                <tr><th>Mesa</th><th>Rake</th><th>Txns</th></tr>
              </thead>
              <tbody>
                {closedSessions.slice(0, 6).map((s: any) => (
                  <tr key={s.id}>
                    <td className="fw-600">{s.table?.name}</td>
                    <td className="text-green">
                      R$ {Number(s.rakePot?.totalRake ?? 0).toFixed(2)}
                    </td>
                    <td>{s._count?.transactions ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
