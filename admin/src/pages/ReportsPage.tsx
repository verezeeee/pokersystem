import { useEffect, useState } from 'react';
import { reportsApi } from '../lib/api';

interface SessionReport {
  sessionId: string;
  table: { name: string };
  startTime: string;
  endTime: string | null;
  totalBuyins: number;
  totalCashouts: number;
  totalRake: number;
  netFlow: number;
}

export default function ReportsPage() {
  const [period, setPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [data, setData] = useState<{ sessions: SessionReport[]; totals: any; sessionCount: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = () => {
    setLoading(true);
    reportsApi.rake(period)
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(fetchReport, [period]);

  const fmt = (n: number) => `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Relatório de Rake</h2>
          <p className="page-subtitle">Análise financeira por período</p>
        </div>
        <div className="flex gap-2 items-center">
          <input
            id="period-input"
            type="month"
            className="form-input"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            style={{ width: 'auto' }}
          />
        </div>
      </div>

      {data && (
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="stat-card">
            <div className="stat-label">Sessões Encerradas</div>
            <div className="stat-value">{data.sessionCount}</div>
            <div className="stat-icon">📋</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Buy-ins</div>
            <div className="stat-value" style={{ fontSize: 20 }}>
              {fmt(data.totals.totalBuyins)}
            </div>
            <div className="stat-icon">💵</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Cashouts</div>
            <div className="stat-value" style={{ fontSize: 20 }}>
              {fmt(data.totals.totalCashouts)}
            </div>
            <div className="stat-icon">💸</div>
          </div>
          <div className="stat-card" style={{ borderColor: 'var(--green)' }}>
            <div className="stat-label">Total Rake Coletado</div>
            <div className="stat-value text-green" style={{ fontSize: 20 }}>
              {fmt(data.totals.totalRake)}
            </div>
            <div className="stat-icon">💰</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-title">Detalhamento por Sessão — {period}</div>
        {loading ? (
          <div className="loading"><div className="spinner" />Carregando relatório...</div>
        ) : !data || data.sessions.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 0' }}>
            <div className="empty-icon">📊</div>
            <div className="empty-text">Nenhuma sessão no período</div>
            <div className="empty-sub">Selecione outro mês ou inicie uma sessão</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mesa</th>
                  <th>Início</th>
                  <th>Fim</th>
                  <th className="text-right">Buy-ins</th>
                  <th className="text-right">Cashouts</th>
                  <th className="text-right">Rake</th>
                  <th className="text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((s) => (
                  <tr key={s.sessionId}>
                    <td className="fw-600">{s.table?.name}</td>
                    <td className="text-muted fs-12">
                      {new Date(s.startTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="text-muted fs-12">
                      {s.endTime
                        ? new Date(s.endTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
                        : <span className="badge badge-green">Aberta</span>}
                    </td>
                    <td className="text-right">{fmt(s.totalBuyins)}</td>
                    <td className="text-right text-muted">{fmt(s.totalCashouts)}</td>
                    <td className="text-right text-green fw-600">{fmt(s.totalRake)}</td>
                    <td className={`text-right fw-600 ${s.netFlow >= 0 ? 'text-green' : 'text-red'}`}>
                      {fmt(s.netFlow)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--border)' }}>
                  <td colSpan={3} className="fw-600">Total</td>
                  <td className="text-right fw-600">{fmt(data.totals.totalBuyins)}</td>
                  <td className="text-right fw-600">{fmt(data.totals.totalCashouts)}</td>
                  <td className="text-right text-green fw-600">{fmt(data.totals.totalRake)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
