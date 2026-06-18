import { useRef, useState } from 'react';
import { NfcDiagnostics } from '../components/NfcDiagnostics';
import { NFC_TEST_TEXT, runNfcScan, writeNfcTestTag } from '../utils/nfc';

export function NfcTestPage() {
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const addLog = (msg: string) => {
    setLog((prev) => [`${new Date().toLocaleTimeString()} — ${msg}`, ...prev].slice(0, 20));
  };

  const handleWriteTest = async () => {
    setBusy(true);
    addLog('Escribiendo "HOLA-NFC-TEST"... acerca etiqueta NTAG vacía y NO la quites hasta terminar.');
    try {
      await writeNfcTestTag();
      addLog('✓ Escritura OK. Ahora prueba leer.');
    } catch (err) {
      addLog(`✗ Escritura falló: ${err instanceof Error ? err.message : 'error'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleReadAny = async () => {
    stopRef.current?.();
    abortRef.current?.abort();

    setBusy(true);
    addLog('Iniciando lectura de CUALQUIER etiqueta...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const stop = await runNfcScan(
        {
          onStarted: () => addLog('NFC activo. Acerca la etiqueta 5 segundos...'),
          onTag: ({ serialNumber, result }) => {
            addLog(`✓ ETIQUETA DETECTADA serial=${serialNumber}`);
            addLog(`  Registros: ${result.recordCount} | Tipos: ${result.recordTypes.join(', ')}`);
            addLog(`  Texto: ${result.rawTexts.join(' | ') || '(vacío)'}`);
            if (result.rawTexts.includes(NFC_TEST_TEXT)) {
              addLog('✓ Test HOLA-NFC-TEST correcto — hardware OK');
            }
            stopRef.current?.();
            setBusy(false);
          },
          onError: (msg) => addLog(`✗ ${msg}`),
        },
        controller.signal
      );
      stopRef.current = stop;
    } catch (err) {
      addLog(`✗ scan falló: ${err instanceof Error ? err.message : 'error'}`);
      setBusy(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    stopRef.current?.();
    setBusy(false);
    addLog('Escaneo detenido.');
  };

  return (
    <section className="page">
      <div className="page-header">
        <h1>Probar NFC (diagnóstico)</h1>
        <p>Test mínimo para saber si el móvil y la etiqueta funcionan, sin carnet.</p>
      </div>

      <NfcDiagnostics />

      <div className="card-panel test-panel">
        <h3>Paso 1 — Escribir test</h3>
        <p>Graba el texto <code>{NFC_TEST_TEXT}</code> en una etiqueta NTAG vacía.</p>
        <button type="button" className="btn btn-primary" onClick={handleWriteTest} disabled={busy}>
          Escribir HOLA-NFC-TEST
        </button>

        <h3>Paso 2 — Leer cualquier etiqueta</h3>
        <p>Si funciona, verás el número serial aunque la etiqueta esté vacía.</p>
        <div className="hero-actions">
          <button type="button" className="btn btn-secondary" onClick={handleReadAny} disabled={busy}>
            Escanear etiqueta
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleStop}>
            Detener
          </button>
        </div>

        <h3>Registro</h3>
        <div className="log-panel">
          {log.length === 0 ? (
            <p className="message info">Los mensajes aparecerán aquí.</p>
          ) : (
            log.map((line, i) => <p key={i} className="log-line">{line}</p>)
          )}
        </div>

        <div className="message info">
          <strong>Si no aparece ningún serial:</strong>
          <ul className="tips-list">
            <li>La etiqueta no es NTAG (tarjetas bancarias NO sirven).</li>
            <li>NFC apagado en Ajustes del móvil.</li>
            <li>Fundas metálicas bloquean la señal.</li>
            <li>Prueba la app &quot;NFC Tools&quot; del Play Store — si tampoco lee, es hardware/etiqueta.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
