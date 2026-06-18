import { useRef, useState } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { NfcDiagnostics } from '../components/NfcDiagnostics';
import { isNfcSupported, runNfcScan } from '../utils/nfc';
import type { Carnet } from '../types/carnet';

export function ReadNfcPage() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);
  const [lastSerial, setLastSerial] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stopScan = () => {
    abortRef.current?.abort();
    stopRef.current?.();
    stopRef.current = null;
    abortRef.current = null;
    setScanning(false);
  };

  const handleToggleScan = async () => {
    if (scanning) {
      stopScan();
      setStatus('Escaneo detenido.');
      return;
    }

    setError(null);
    setCarnet(null);
    setLastSerial(null);
    setDebugInfo(null);
    setStatus('Iniciando escaneo...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const stop = await runNfcScan(
        {
          onStarted: () => {
            setScanning(true);
            setStatus('NFC ACTIVO — acerca la etiqueta a la parte trasera del móvil.');
          },
          onTag: ({ serialNumber, result }) => {
            setLastSerial(serialNumber);
            setDebugInfo(
              `Serial: ${serialNumber} | Registros: ${result.recordCount} [${result.recordTypes.join(', ')}] | Texto: ${result.rawTexts.join(' | ') || '(vacío)'}`
            );

            if (result.carnet) {
              setCarnet(result.carnet);
              setStatus(`¡Etiqueta detectada! Serial: ${serialNumber}`);
              setError(null);
              stopScan();
            } else {
              setStatus(`Etiqueta detectada (serial ${serialNumber}) pero no es un carnet de esta app.`);
              setError('Graba primero con Crear perfil → Escribir en etiqueta.');
            }
          },
          onError: (msg) => setError(msg),
        },
        controller.signal
      );
      stopRef.current = stop;
    } catch (err) {
      setScanning(false);
      setError(err instanceof Error ? err.message : 'Error al escanear');
    }
  };

  return (
    <section className="page read-page">
      <div className="page-header">
        <h1>Leer carnet NFC</h1>
        <p>Si el hardware funciona, verás el número serial al acercar cualquier etiqueta.</p>
      </div>

      <NfcDiagnostics />

      <div className="read-layout">
        <div className="reader-panel card-panel">
          <div className={`nfc-scanner ${scanning ? 'active' : ''}`}>
            <div className="nfc-scanner__rings"><span /><span /><span /></div>
            <div className="nfc-scanner__icon">{scanning ? 'ON' : 'NFC'}</div>
          </div>

          {isNfcSupported() ? (
            <>
              <button type="button" className="btn btn-primary full-width" onClick={handleToggleScan}>
                {scanning ? 'Detener escaneo' : 'Iniciar lectura NFC'}
              </button>
              <p className="message info">
                Quita la funda del móvil. Usa etiqueta <strong>NTAG213/215</strong> (redonda/blanca).
                Mantén 5 segundos quieto. Prueba varias zonas de la parte trasera.
              </p>
            </>
          ) : (
            <p className="message error">NFC no disponible en este navegador.</p>
          )}

          {status && <p className="message success">{status}</p>}
          {lastSerial && <p className="message success">Último serial detectado: {lastSerial}</p>}
          {error && <p className="message error">{error}</p>}
          {debugInfo && (
            <details className="debug-panel" open>
              <summary>Detalle técnico</summary>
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
              <h2>Sin carnet aún</h2>
              <p>Si al acercar la etiqueta NO aparece ningún serial arriba, el problema es hardware o tipo de etiqueta.</p>
              <p className="message info">
                Ve a <strong>Probar NFC</strong> en el menú para un test básico con &quot;HOLA-NFC-TEST&quot;.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
