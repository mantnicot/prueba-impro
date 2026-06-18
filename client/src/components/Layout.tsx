import { Link, Outlet, useLocation } from 'react-router-dom';

export function Layout() {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          <span className="brand__icon">NFC</span>
          <div>
            <strong>Carnet Virtual</strong>
            <small>Sistema de identificación</small>
          </div>
        </Link>

        <nav className="app-nav">
          <Link to="/crear" className={isActive('/crear') ? 'active' : ''}>
            Crear perfil
          </Link>
          <Link to="/leer" className={isActive('/leer') ? 'active' : ''}>
            Leer NFC
          </Link>
          <Link to="/probar-nfc" className={isActive('/probar-nfc') ? 'active' : ''}>
            Probar NFC
          </Link>
        </nav>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
