# Carnet Virtual NFC

App **solo frontend** para probar carnets con NFC. Sin base de datos: los datos del perfil se graban directamente en la etiqueta NFC.

## Despliegue en Vercel

1. Conecta el repo [mantnicot/prueba-impro](https://github.com/mantnicot/prueba-impro) en Vercel.
2. Configura el proyecto con:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

### Variables de entorno (Vercel)

| Variable | Obligatoria | Valor ejemplo | Descripción |
|----------|-------------|---------------|-------------|
| `VITE_APP_TITLE` | No | `Carnet Virtual NFC` | Título mostrado en la página de inicio |

**No necesitas más variables.** La app no usa backend ni base de datos.

## Uso en móvil

1. Abre la URL de Vercel en **Chrome para Android** (HTTPS obligatorio para Web NFC).
2. **Crear perfil** → genera el carnet → **Escribir en etiqueta NFC**.
3. En otro móvil (o el mismo), ve a **Leer NFC** y acerca la etiqueta.

### Compatibilidad NFC

| Dispositivo | Soporte |
|-------------|---------|
| Android + Chrome | Lectura y escritura |
| iPhone | No (Safari no expone Web NFC) |
| PC | No |

## Desarrollo local

```bash
cd client
npm install
npm run dev
```

Abre http://localhost:5173 (NFC real solo funciona con HTTPS o localhost en Android).

## Formato en la etiqueta

```
nfc-carnet:{"id":"...","n":"María","a":"García","e":"maria@empresa.com",...}
```

La foto no se graba en NFC por límite de capacidad de la etiqueta (~480 bytes).
