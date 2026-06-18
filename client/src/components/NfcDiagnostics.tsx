import { getNfcDiagnostics } from '../utils/nfc';

export function NfcDiagnostics() {
  const d = getNfcDiagnostics();

  return (
    <div className={`nfc-diagnostics ${d.canUse ? 'ok' : 'fail'}`}>
      <strong>Estado NFC:</strong> {d.reason}
      <details>
        <summary>Ver diagnóstico completo</summary>
        <ul>
          <li>HTTPS: {d.secureContext ? 'Sí' : 'No'}</li>
          <li>Android: {d.isAndroid ? 'Sí' : 'No'}</li>
          <li>Chrome: {d.isChrome ? 'Sí' : 'No'}</li>
          <li>Web NFC API: {d.hasNdefReader ? 'Sí' : 'No'}</li>
        </ul>
      </details>
    </div>
  );
}
