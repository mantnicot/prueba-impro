import { Link } from 'react-router-dom';

const appTitle = import.meta.env.VITE_APP_TITLE || 'Carnet Virtual NFC';

export function HomePage() {
  return (
    <section className="page home-page">
      <div className="hero-panel">
        <p className="eyebrow">Sistema NFC</p>
        <h1>{appTitle}</h1>
        <p className="lead">
          Crea un perfil, graba el carnet en una etiqueta NFC y léelo desde cualquier móvil Android
          con Chrome. Sin base de datos: toda la información viaja en la etiqueta.
        </p>

        <div className="hero-actions">
          <Link to="/crear" className="btn btn-primary">
            Crear perfil y carnet
          </Link>
          <Link to="/leer" className="btn btn-secondary">
            Leer carnet NFC
          </Link>
        </div>
      </div>

      <div className="steps-grid">
        <article className="step-card">
          <span className="step-number">1</span>
          <h3>Crea el perfil</h3>
          <p>Completa nombre, contacto y empresa. El carnet se genera en el navegador.</p>
        </article>
        <article className="step-card">
          <span className="step-number">2</span>
          <h3>Escribe en NFC</h3>
          <p>Con Chrome en Android, graba los datos del carnet en una etiqueta NTAG.</p>
        </article>
        <article className="step-card">
          <span className="step-number">3</span>
          <h3>Lee en otro móvil</h3>
          <p>Abre la app en Vercel, escanea la etiqueta y muestra el perfil al instante.</p>
        </article>
      </div>
    </section>
  );
}
