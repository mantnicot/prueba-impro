import type { Carnet } from '../types/carnet';

interface CarnetCardProps {
  carnet: Carnet;
  showId?: boolean;
}

export function CarnetCard({ carnet, showId = false }: CarnetCardProps) {
  const initials = `${carnet.nombre[0] ?? ''}${carnet.apellido[0] ?? ''}`.toUpperCase();
  const createdDate = new Date(carnet.created_at).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="carnet-card">
      <div className="carnet-card__header">
        <div className="carnet-card__chip" aria-hidden="true" />
        <span className="carnet-card__brand">Carnet Virtual NFC</span>
      </div>

      <div className="carnet-card__body">
        <div className="carnet-card__photo">
          {carnet.foto ? (
            <img src={carnet.foto} alt={`${carnet.nombre} ${carnet.apellido}`} />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="carnet-card__info">
          <h2>
            {carnet.nombre} {carnet.apellido}
          </h2>
          {carnet.cargo && <p className="carnet-card__role">{carnet.cargo}</p>}
          {carnet.empresa && <p className="carnet-card__company">{carnet.empresa}</p>}
        </div>
      </div>

      <div className="carnet-card__footer">
        <div>
          <span className="label">Email</span>
          <span>{carnet.email}</span>
        </div>
        {carnet.telefono && (
          <div>
            <span className="label">Teléfono</span>
            <span>{carnet.telefono}</span>
          </div>
        )}
        <div>
          <span className="label">Emitido</span>
          <span>{createdDate}</span>
        </div>
        {showId && (
          <div className="carnet-card__id">
            <span className="label">ID NFC</span>
            <code>{carnet.id}</code>
          </div>
        )}
      </div>

      <div className="carnet-card__nfc-badge">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z"
          />
        </svg>
        NFC
      </div>
    </div>
  );
}
