import { useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import { NfcDiagnostics } from '../components/NfcDiagnostics';
import {
  beginNfcReadOnce,
  beginNfcWrite,
  createCarnetLocal,
  getNfcPayloadSize,
  isNfcSupported,
  NFC_MAX_BYTES,
} from '../utils/nfc';
import type { Carnet } from '../types/carnet';

const emptyForm = {
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  empresa: '',
  cargo: '',
};

export function CreateProfilePage() {
  const [form, setForm] = useState(emptyForm);
  const [foto, setFoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nfcLoading, setNfcLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nfcMessage, setNfcMessage] = useState<string | null>(null);
  const [carnet, setCarnet] = useState<Carnet | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const carnetRef = useRef<Carnet | null>(null);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setFoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNfcMessage(null);

    try {
      const created = createCarnetLocal({ ...form, foto: foto ?? undefined });
      const size = getNfcPayloadSize(created);
      if (size > NFC_MAX_BYTES) {
        setError(`Carnet demasiado grande (${size} bytes). Acorta empresa o cargo.`);
        return;
      }
      carnetRef.current = created;
      setCarnet(created);
      setForm(emptyForm);
      setFoto(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleWriteNfc = () => {
    const current = carnetRef.current ?? carnet;
    if (!current) return;

    setNfcLoading(true);
    setNfcMessage('Acerca la etiqueta vacía al móvil...');
    setError(null);

    beginNfcWrite(
      current,
      () => {
        setNfcLoading(false);
        setNfcMessage('¡Grabado! Pulsa Verificar lectura para comprobar.');
      },
      (msg) => {
        setNfcLoading(false);
        setError(msg);
        setNfcMessage(null);
      }
    );
  };

  const handleVerifyRead = () => {
    setVerifyLoading(true);
    setNfcMessage('NFC activo — acerca la etiqueta grabada...');
    setError(null);

    beginNfcReadOnce(
      (result) => {
        setVerifyLoading(false);
        if (result.carnet) {
          setNfcMessage(`Verificación OK: ${result.carnet.nombre} ${result.carnet.apellido}`);
        } else {
          setError(
            `Etiqueta detectada pero sin carnet válido: ${result.rawTexts.join(' | ') || 'vacío'}`
          );
          setNfcMessage(null);
        }
      },
      (msg) => {
        setVerifyLoading(false);
        setError(msg);
        setNfcMessage(null);
      },
      () => {
        setNfcMessage('NFC activo — acerca la etiqueta grabada...');
      }
    );
  };

  const handleNewProfile = () => {
    carnetRef.current = null;
    setCarnet(null);
    setNfcMessage(null);
    setError(null);
  };

  const payloadSize = carnet ? getNfcPayloadSize(carnet) : 0;

  return (
    <section className="page create-page">
      <div className="page-header">
        <h1>Crear perfil de usuario</h1>
        <p>Genera el carnet y grábalo en una etiqueta NFC.</p>
      </div>

      <NfcDiagnostics />

      <div className="create-layout">
        {!carnet ? (
          <form className="profile-form card-panel" onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>
                Nombre *
                <input name="nombre" value={form.nombre} onChange={handleChange} required placeholder="María" />
              </label>
              <label>
                Apellido *
                <input name="apellido" value={form.apellido} onChange={handleChange} required placeholder="García" />
              </label>
              <label className="full-width">
                Email *
                <input name="email" type="email" value={form.email} onChange={handleChange} required placeholder="maria@empresa.com" />
              </label>
              <label>
                Teléfono
                <input name="telefono" value={form.telefono} onChange={handleChange} placeholder="+34 600 000 000" />
              </label>
              <label>
                Empresa
                <input name="empresa" value={form.empresa} onChange={handleChange} placeholder="Acme" />
              </label>
              <label className="full-width">
                Cargo
                <input name="cargo" value={form.cargo} onChange={handleChange} placeholder="Analista" />
              </label>
              <label className="full-width">
                Foto (solo pantalla, no va al NFC)
                <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} />
              </label>
            </div>
            {error && <p className="message error">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Generando...' : 'Generar carnet virtual'}
            </button>
          </form>
        ) : (
          <div className="success-panel card-panel">
            <h2>¡Carnet listo!</h2>
            <CarnetCard carnet={carnet} showId />
            <p className="message info">Tamaño NFC: {payloadSize} / {NFC_MAX_BYTES} bytes</p>

            <div className="nfc-actions">
              {isNfcSupported() ? (
                <>
                  <button type="button" className="btn btn-primary" onClick={handleWriteNfc} disabled={nfcLoading || verifyLoading}>
                    {nfcLoading ? 'Esperando etiqueta para grabar...' : '1. Escribir en etiqueta NFC'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleVerifyRead} disabled={nfcLoading || verifyLoading}>
                    {verifyLoading ? 'Esperando etiqueta para leer...' : '2. Verificar lectura'}
                  </button>
                </>
              ) : (
                <p className="message error">Usa Chrome en Android para grabar.</p>
              )}
              <button type="button" className="btn btn-secondary" onClick={handleNewProfile}>
                Crear otro perfil
              </button>
            </div>

            {nfcMessage && <p className="message success">{nfcMessage}</p>}
            {error && <p className="message error">{error}</p>}
          </div>
        )}

        <aside className="info-panel card-panel">
          <h3>Pasos exactos</h3>
          <ol className="steps-ordered">
            <li>Genera el carnet.</li>
            <li>Pulsa <strong>Escribir</strong> y acerca etiqueta NTAG vacía.</li>
            <li>Pulsa <strong>Verificar</strong> y acerca la misma etiqueta.</li>
            <li>Si verifica OK, prueba en Leer NFC.</li>
          </ol>
        </aside>
      </div>
    </section>
  );
}
