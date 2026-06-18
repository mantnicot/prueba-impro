import { useRef, useState, type FormEvent, type ChangeEvent } from 'react';
import { CarnetCard } from '../components/CarnetCard';
import {
  createCarnetLocal,
  getNfcPayloadSize,
  isNfcSupported,
  NFC_MAX_BYTES,
  readNfcTagOnce,
  writeNfcTag,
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
        setError(
          `El carnet ocupa ${size} bytes y no cabe en una etiqueta NFC estándar (máx. ~${NFC_MAX_BYTES}). Acorta empresa o cargo.`
        );
        return;
      }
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

  const handleWriteNfc = async () => {
    if (!carnet) return;

    setNfcLoading(true);
    setNfcMessage(null);
    setError(null);

    try {
      await writeNfcTag(carnet);
      setNfcMessage(
        '¡Etiqueta grabada! Pulsa "Verificar lectura" o ve a Leer NFC en otro móvil.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo escribir en NFC');
    } finally {
      setNfcLoading(false);
    }
  };

  const handleVerifyRead = async () => {
    setVerifyLoading(true);
    setError(null);
    setNfcMessage(null);

    try {
      setNfcMessage('Acerca la etiqueta que acabas de grabar...');
      const result = await readNfcTagOnce();
      if (result.carnet) {
        setNfcMessage(`Verificación OK: se leyó ${result.carnet.nombre} ${result.carnet.apellido}`);
      } else {
        setError(
          `La etiqueta respondió pero sin carnet válido. Datos: ${result.rawTexts.join(' | ') || 'vacío'}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falló la verificación');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleNewProfile = () => {
    setCarnet(null);
    setNfcMessage(null);
    setError(null);
  };

  const payloadSize = carnet ? getNfcPayloadSize(carnet) : 0;

  return (
    <section className="page create-page">
      <div className="page-header">
        <h1>Crear perfil de usuario</h1>
        <p>Completa los datos y graba el carnet directamente en una etiqueta NFC.</p>
      </div>

      <div className="create-layout">
        {!carnet ? (
          <form className="profile-form card-panel" onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>
                Nombre *
                <input
                  name="nombre"
                  value={form.nombre}
                  onChange={handleChange}
                  required
                  placeholder="María"
                />
              </label>
              <label>
                Apellido *
                <input
                  name="apellido"
                  value={form.apellido}
                  onChange={handleChange}
                  required
                  placeholder="García"
                />
              </label>
              <label className="full-width">
                Email *
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="maria@empresa.com"
                />
              </label>
              <label>
                Teléfono
                <input
                  name="telefono"
                  value={form.telefono}
                  onChange={handleChange}
                  placeholder="+34 600 000 000"
                />
              </label>
              <label>
                Empresa
                <input
                  name="empresa"
                  value={form.empresa}
                  onChange={handleChange}
                  placeholder="Acme S.L."
                />
              </label>
              <label className="full-width">
                Cargo
                <input
                  name="cargo"
                  value={form.cargo}
                  onChange={handleChange}
                  placeholder="Desarrolladora senior"
                />
              </label>
              <label className="full-width">
                Foto de perfil (solo en pantalla, no se graba en NFC)
                <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} />
              </label>
            </div>

            {error && <p className="message error">{error}</p>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Generando carnet...' : 'Generar carnet virtual'}
            </button>
          </form>
        ) : (
          <div className="success-panel card-panel">
            <div className="success-header">
              <h2>¡Carnet listo!</h2>
              <p>Graba estos datos en una etiqueta NFC. No se usa base de datos: todo va en la etiqueta.</p>
            </div>

            <CarnetCard carnet={carnet} showId />

            <p className="message info">
              Tamaño en NFC: {payloadSize} / {NFC_MAX_BYTES} bytes
            </p>

            <div className="nfc-actions">
              {isNfcSupported() ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleWriteNfc}
                    disabled={nfcLoading || verifyLoading}
                  >
                    {nfcLoading ? 'Acerca la etiqueta para grabar...' : 'Escribir en etiqueta NFC'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleVerifyRead}
                    disabled={nfcLoading || verifyLoading}
                  >
                    {verifyLoading ? 'Acerca la etiqueta para verificar...' : 'Verificar lectura ahora'}
                  </button>
                </>
              ) : (
                <p className="message info">
                  Web NFC solo funciona en Chrome para Android. Abre esta página en tu móvil Android
                  para grabar la etiqueta.
                </p>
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
          <h3>¿Cómo funciona?</h3>
          <ul>
            <li>El carnet se genera en el navegador, sin servidor ni base de datos.</li>
            <li>Al escribir NFC, se graban nombre, email y datos en la etiqueta.</li>
            <li>Cualquier móvil Android con Chrome puede leer la etiqueta y ver el carnet.</li>
          </ul>
          <p className="message info">
            La foto solo se ve al crear el carnet. Las etiquetas NFC tienen poca capacidad y no
            guardan imágenes.
          </p>
        </aside>
      </div>
    </section>
  );
}
