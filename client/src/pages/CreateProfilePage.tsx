import { useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { NfcDiagnostics } from '../components/NfcDiagnostics';
import {
  createCarnetLocal,
  getNfcPayloadSize,
  isNfcSupported,
  NFC_MAX_BYTES,
  runNfcScan,
  writeNfcTag,
} from '../utils/nfc';
import type { Carnet } from '../types/carnet';

const emptyForm = { nombre: '', apellido: '', email: '', telefono: '', empresa: '', cargo: '' };

export function CreateProfilePage() {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [nfcLoading, setNfcLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nfcMessage, setNfcMessage] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);
  const carnetRef = useRef<Carnet | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const created = createCarnetLocal({ ...form });
      if (getNfcPayloadSize(created) > NFC_MAX_BYTES) {
        setError('Carnet demasiado grande. Acorta los textos.');
        return;
      }
      carnetRef.current = created;
      setCarnet(created);
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  const handleWriteNfc = async () => {
    const current = carnetRef.current ?? carnet;
    if (!current) return;

    setNfcLoading(true);
    setNfcMessage('Mantén la etiqueta en el móvil hasta que diga Grabado OK...');
    setError(null);

    try {
      await writeNfcTag(current);
      setNfcMessage('¡Grabado OK! Ahora pulsa Verificar lectura.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al escribir');
      setNfcMessage(null);
    } finally {
      setNfcLoading(false);
    }
  };

  const handleVerifyRead = async () => {
    setVerifyLoading(true);
    setError(null);
    setNfcMessage('Escaneando... acerca la etiqueta.');

    abortRef.current?.abort();
    stopRef.current?.();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const stop = await runNfcScan(
        {
          onStarted: () => setNfcMessage('NFC activo — acerca la etiqueta grabada...'),
          onTag: ({ serialNumber, result }) => {
            stopRef.current?.();
            setVerifyLoading(false);
            if (result.carnet) {
              setNfcMessage(`Verificación OK (serial ${serialNumber}): ${result.carnet.nombre} ${result.carnet.apellido}`);
            } else {
              setError(`Etiqueta ${serialNumber} leída pero sin carnet: ${result.rawTexts.join(' | ') || 'vacío'}`);
              setNfcMessage(null);
            }
          },
          onError: (msg) => {
            setVerifyLoading(false);
            setError(msg);
            setNfcMessage(null);
          },
        },
        controller.signal
      );
      stopRef.current = stop;
    } catch (err) {
      setVerifyLoading(false);
      setError(err instanceof Error ? err.message : 'Error al verificar');
      setNfcMessage(null);
    }
  };

  const payloadSize = carnet ? getNfcPayloadSize(carnet) : 0;

  return (
    <section className="page create-page">
      <div className="page-header">
        <h1>Crear perfil de usuario</h1>
        <p>Genera el carnet y grábalo en una etiqueta NTAG.</p>
      </div>

      <NfcDiagnostics />

      <div className="create-layout">
        {!carnet ? (
          <form className="profile-form card-panel" onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>Nombre *<input name="nombre" value={form.nombre} onChange={handleChange} required /></label>
              <label>Apellido *<input name="apellido" value={form.apellido} onChange={handleChange} required /></label>
              <label className="full-width">Email *<input name="email" type="email" value={form.email} onChange={handleChange} required /></label>
              <label>Teléfono<input name="telefono" value={form.telefono} onChange={handleChange} /></label>
              <label>Empresa<input name="empresa" value={form.empresa} onChange={handleChange} /></label>
              <label className="full-width">Cargo<input name="cargo" value={form.cargo} onChange={handleChange} /></label>
            </div>
            {error && <p className="message error">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={loading}>Generar carnet</button>
          </form>
        ) : (
          <div className="success-panel card-panel">
            <h2>Carnet listo</h2>
            <CarnetCard carnet={carnet} showId />
            <p className="message info">Tamaño: {payloadSize} bytes</p>
            <div className="nfc-actions">
              {isNfcSupported() && (
                <>
                  <button type="button" className="btn btn-primary" onClick={handleWriteNfc} disabled={nfcLoading || verifyLoading}>
                    {nfcLoading ? 'Esperando etiqueta para GRABAR...' : '1. Escribir en etiqueta'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleVerifyRead} disabled={nfcLoading || verifyLoading}>
                    {verifyLoading ? 'Esperando etiqueta para LEER...' : '2. Verificar lectura'}
                  </button>
                </>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => { carnetRef.current = null; setCarnet(null); }}>
                Crear otro
              </button>
            </div>
            {nfcMessage && <p className="message success">{nfcMessage}</p>}
            {error && <p className="message error">{error}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
