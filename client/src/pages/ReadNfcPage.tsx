import { useRef, useState } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { NfcDiagnostics } from '../components/NfcDiagnostics';
import { beginNfcScan, getNfcDiagnostics, isNfcSupported } from '../utils/nfc';
import type { Carnet } from '../types/carnet';

export function ReadNfcPage() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);
  const [tagDetected, setTagDetected] = useState(false);
  const stopScanRef = useRef<(() => void) | null>(null);

  const handleToggleScan = () => {
    if (scanning) {
      stopScanRef.current?.();
      stopScanRef.current = null;
      setScanning(false);
      setStatus('Escaneo detenido.');
      return;
    }

    setError(null);
    setCarnet(null);
    setDebugInfo(null);
    setTagDetected(false);
    setStatus('Solicitando NFC...');

    // scan() se llama SINCRÓNICAMENTE aquí — crítico para Chrome
    const stop = beginNfcScan(
      (result) => {
        setTagDetected(true);
        setDebugInfo(
          `Registros: [${result.recordTypes.join(', ')}] | Datos: ${result.rawTexts.join(' | ') || '(vacío)'}`
        );

        if (result.carnet) {
          stopScanRef.current?.();
          stopScanRef.current = null;
          setScanning(false);
          setCarnet(result.carnet);
          setStatus('Carnet leído correctamente.');
          setError(null);
        } else if (result.rawTexts.length > 0) {
          setError('Etiqueta detectada pero no es un carnet de esta app. Vuelve a grabarla.');
        } else {
          setError('Etiqueta detectada pero vacía o ilegible.');
        }
      },
      (message) => {
        setError(message);
        if (!tagDetected) setScanning(false);
      },
      () => {
        setScanning(true);
        setStatus('NFC activo. Acerca la etiqueta a la parte trasera del móvil.');
      }
    );

    stopScanRef.current = stop;
    if (!getNfcDiagnostics().canUse) {
      setScanning(false);
    }
  };

  return (
    <section className="page read-page">
      <div className="page-header">
        <h1>Leer carnet NFC</h1>
        <p>Acerca una etiqueta grabada con esta app.</p>
      </div>

      <NfcDiagnostics />

      <div className="read-layout">
        <div className="reader-panel card-panel">
          <div className={`nfc-scanner ${scanning ? 'active' : ''}`}>
            <div className="nfc-scanner__rings">
              <span />
              <span />
              <span />
            </div>
            <div className="nfc-scanner__icon">NFC</div>
          </div>

          {isNfcSupported() ? (
            <>
              <button type="button" className="btn btn-primary full-width" onClick={handleToggleScan}>
                {scanning ? 'Detener escaneo' : 'Iniciar lectura NFC'}
              </button>
              <p className="message info">
                1. Pulsa el botón · 2. Espera &quot;NFC activo&quot; · 3. Acerca la etiqueta 3 seg ·
                4. Prueba distintas zonas de la parte trasera del móvil
              </p>
            </>
          ) : (
            <p className="message error">{getNfcDiagnostics().reason}</p>
          )}

          {status && <p className="message success">{status}</p>}
          {error && <p className="message error">{error}</p>}
          {debugInfo && (
            <details className="debug-panel" open>
              <summary>Última detección</summary>
              <code>{debugInfo}</code>
            </details>
          )}
        </div>

        <div className="result-panel">
          {carnet ? (
            <>
              <h2>Datos del carnet</h2>
              <CarnetCard carnet={carnet} showId />
            </>
          ) : (
            <div className="empty-result card-panel">
              <h2>Sin lectura aún</h2>
              <ul className="tips-list">
                <li>NFC activado en Ajustes → Conexiones.</li>
                <li>Solo Google Chrome en Android.</li>
                <li>Etiqueta NTAG (no tarjeta bancaria).</li>
                <li>Grabar primero desde Crear perfil.</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
