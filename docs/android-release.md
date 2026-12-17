# Android: firma, versiones y AAB para Google Play

Guía de la Fase 8 (ADR-0011). Lo que no está en Git (claves y contraseñas) se crea una sola vez y
se guarda fuera del repositorio.

## 1. Crear la clave de subida (una vez)

Google Play usa **Play App Signing**: Google guarda la clave con la que se firma la app que llega a
los teléfonos y nosotros solo firmamos los AAB con una **clave de subida**. Si la clave de subida
se pierde o se filtra, se pide un restablecimiento en Play Console.

```bash
keytool -genkeypair -v \
  -keystore ~/camellia-upload.jks \
  -alias camellia-upload \
  -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=ddsr1809, O=Camellia Tiles"
```

- Guardar el `.jks` y las contraseñas en un gestor de contraseñas y en una copia de seguridad.
- **Nunca** dentro del repositorio (`.gitignore` ya excluye `*.jks`, `*.keystore` y
  `keystore.properties`).

## 2. Secretos del repositorio (CI)

GitHub → *Settings* → *Secrets and variables* → *Actions* → *New repository secret*:

| Secreto | Valor |
|---|---|
| `ANDROID_UPLOAD_KEYSTORE_BASE64` | El `.jks` en base64: `base64 -w0 ~/camellia-upload.jks` |
| `ANDROID_UPLOAD_STORE_PASSWORD` | Contraseña del almacén |
| `ANDROID_UPLOAD_KEY_ALIAS` | `camellia-upload` |
| `ANDROID_UPLOAD_KEY_PASSWORD` | Contraseña de la clave (con `keytool` suele ser la misma) |

## 3. Generar el AAB

**En el CI (recomendado):** al subir una etiqueta `v*` (por ejemplo `v0.8.0-fase8`) el job
«AAB de release (Android)» genera `app-release.aab` firmado y lo deja como artefacto. También desde
Actions → **CI** → «Run workflow» con **release**; el campo «build» (0–99) sirve para volver a subir
la misma versión con otro `versionCode`.

**En local** (opcional): crear `apps/client/android/keystore.properties` (ignorado por Git):

```properties
storeFile=/ruta/absoluta/camellia-upload.jks
storePassword=…
keyAlias=camellia-upload
keyPassword=…
```

y ejecutar `pnpm android:aab`. El AAB queda en
`apps/client/android/app/build/outputs/bundle/release/app-release.aab`. Sin `keystore.properties`
sale **sin firmar** (Gradle lo avisa) y Google Play lo rechaza.

## 4. Versiones

`tools/android/version.mjs` calcula la versión desde la etiqueta:

| Etiqueta | `versionName` | `versionCode` |
|---|---|---|
| `v0.8.0-fase8` | `0.8.0-fase8` | 80000 |
| `v1.0.0` | `1.0.0` | 1000000 |
| `v1.0.0` + build 1 | `1.0.0` | 1000001 |

Fórmula: MAJOR·1 000 000 + MINOR·10 000 + PATCH·100 + build. Google Play exige que cada AAB tenga
un `versionCode` mayor que el anterior: no reutilizar etiquetas ni bajar de versión.

## 5. Primera subida a Play Console (Fases 10 y 11)

1. Crear la app en Play Console con el paquete `com.ddsr1809.camelliatiles` (**no se puede
   cambiar después**: confirmarlo antes de la primera subida).
2. Aceptar Play App Signing (por defecto en apps nuevas) y subir el AAB a **Prueba interna** o
   **Prueba cerrada**.
3. Cuentas personales nuevas: prueba cerrada con al menos 12 testers durante 14 días antes de pedir
   producción (`docs/testers.md`).

## 6. Iconos y splash

Los recursos de `apps/client/android/app/src/main/res/` (icono adaptativo, monocromo, iconos de
Android 7, splash e icono de notificación) se generan con `pnpm icons` desde
`art-source/brand/logo_symbol.svg`. No se editan a mano; `pnpm icons:check` lo comprueba en el CI.
