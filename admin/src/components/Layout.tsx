import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const nav = [
  { icon: '🏠', label: 'Dashboard', path: '/' },
  { icon: '🃏', label: 'Mesas', path: '/tables' },
  { icon: '👤', label: 'Jogadores', path: '/players' },
  { icon: '📊', label: 'Relatórios', path: '/reports' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initials = user?.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">♠</div>
          <div className="sidebar-logo-text">Poker<span>Admin</span></div>
        </div>
        <nav className="sidebar-nav">
          {nav.map((item) => (
            <div
              key={item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
              id={`nav-${item.label.toLowerCase()}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="nav-item" onClick={logout} id="nav-logout">
            <span className="nav-icon">🚪</span>
            Sair
          </div>
        </div>
      </aside>
      <div className="main-content">
        <header className="topbar">
          <h1 className="topbar-title">{nav.find((n) => n.path === location.pathname)?.label ?? 'Dashboard'}</h1>
          <div className="topbar-actions">
            <div className="user-badge">
              <div className="user-avatar">{initials}</div>
              <span>{user?.name}</span>
              <span className="badge badge-blue">{user?.role}</span>
            </div>
          </div>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
