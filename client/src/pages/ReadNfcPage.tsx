import { useEffect, useState } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { isNfcSupported, startNfcScan } from '../utils/nfc';
import type { Carnet } from '../types/carnet';

export function ReadNfcPage() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);

  useEffect(() => {
    if (!scanning) return;

    setStatus('Escaneando... Acerca la etiqueta NFC al dispositivo.');
    setError(null);
    setCarnet(null);

    const stop = startNfcScan(
      (data) => {
        setScanning(false);
        setCarnet(data);
        setStatus('Carnet leído correctamente desde la etiqueta NFC.');
      },
      (message) => {
        setError(message);
      }
    );

    return stop;
  }, [scanning]);

  return (
    <section className="page read-page">
      <div className="page-header">
        <h1>Leer carnet NFC</h1>
        <p>Acerca una etiqueta grabada con esta app y muestra el perfil del titular al instante.</p>
      </div>

      <div className="read-layout">
        <div className="reader-panel card-panel">
          <div className={`nfc-scanner ${scanning ? 'active' : ''}`}>
            <div className="nfc-scanner__rings">
              <span />
              <span />
              <span />
            </div>
            <div className="nfc-scanner__icon">
              <svg viewBox="0 0 64 64" width="48" height="48" aria-hidden="true">
                <rect x="8" y="8" width="48" height="48" rx="8" fill="none" stroke="currentColor" strokeWidth="3" />
                <path d="M20 32h24M32 20v24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
          </div>

          {isNfcSupported() ? (
            <button
              type="button"
              className="btn btn-primary full-width"
              onClick={() => setScanning((s) => !s)}
            >
              {scanning ? 'Detener escaneo' : 'Iniciar lectura NFC'}
            </button>
          ) : (
            <p className="message info">
              Web NFC requiere <strong>Chrome en Android</strong> y la app desplegada en{' '}
              <strong>HTTPS</strong> (por ejemplo en Vercel). iPhone y PC no soportan lectura NFC
              en el navegador.
            </p>
          )}

          {status && !error && <p className="message success">{status}</p>}
          {error && <p className="message error">{error}</p>}
        </div>

        <div className="result-panel">
          {carnet ? (
            <>
              <h2>Datos del carnet</h2>
              <CarnetCard carnet={carnet} showId />
              {!carnet.foto && (
                <p className="message info">
                  La foto no viaja en la etiqueta NFC; solo se muestran los datos grabados.
                </p>
              )}
            </>
          ) : (
            <div className="empty-result card-panel">
              <h2>Sin lectura aún</h2>
              <p>
                Escanea una etiqueta NFC creada con esta app. Los datos se leen directamente de la
                etiqueta, sin base de datos.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
