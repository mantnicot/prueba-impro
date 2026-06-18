import { useRef, useState } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { isNfcSupported, startNfcScanSession } from '../utils/nfc';
import type { Carnet } from '../types/carnet';

export function ReadNfcPage() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);
  const stopScanRef = useRef<(() => void) | null>(null);

  const handleToggleScan = async () => {
    if (scanning) {
      stopScanRef.current?.();
      stopScanRef.current = null;
      setScanning(false);
      setStatus('Escaneo detenido.');
      return;
    }

    setScanning(true);
    setError(null);
    setCarnet(null);
    setDebugInfo(null);
    setStatus('Escaneando... Acerca la parte trasera del móvil a la etiqueta NFC.');

    const stop = await startNfcScanSession(
      (result) => {
        setDebugInfo(
          `Registros: [${result.recordTypes.join(', ')}] | Datos: ${result.rawTexts.join(' | ') || '(vacío)'}`
        );

        if (result.carnet) {
          stopScanRef.current?.();
          stopScanRef.current = null;
          setScanning(false);
          setCarnet(result.carnet);
          setStatus('Carnet leído correctamente desde la etiqueta NFC.');
          setError(null);
        } else {
          setError(
            'Se leyó la etiqueta pero no contiene un carnet de esta app. ¿La grabaste con "Escribir en etiqueta NFC"?'
          );
        }
      },
      (message) => {
        setError(message);
      }
    );

    stopScanRef.current = stop;
    if (!stop) {
      setScanning(false);
    }
  };

  const nfcAvailable = isNfcSupported();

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

          {nfcAvailable ? (
            <>
              <button
                type="button"
                className="btn btn-primary full-width"
                onClick={handleToggleScan}
              >
                {scanning ? 'Detener escaneo' : 'Iniciar lectura NFC'}
              </button>
              <p className="message info">
                Pulsa iniciar, <strong>luego</strong> acerca la etiqueta. Mantén el móvil 2–3 segundos
                quieto sobre la etiqueta.
              </p>
            </>
          ) : (
            <p className="message error">
              Web NFC no disponible en este navegador. Debes usar <strong>Chrome en Android</strong>.
              {typeof navigator !== 'undefined' && (
                <span className="debug-line"> Detectado: {navigator.userAgent.slice(0, 80)}…</span>
              )}
            </p>
          )}

          {status && !error && <p className="message success">{status}</p>}
          {error && <p className="message error">{error}</p>}
          {debugInfo && (
            <details className="debug-panel">
              <summary>Datos técnicos de la última lectura</summary>
              <code>{debugInfo}</code>
            </details>
          )}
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
              <ul className="tips-list">
                <li>Activa NFC en Ajustes del móvil.</li>
                <li>Usa Chrome (no Samsung Internet ni Firefox).</li>
                <li>La etiqueta debe haberse grabado desde esta misma app.</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
