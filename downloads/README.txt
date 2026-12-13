CA7RIEL & PACO — MODO PAPOTA · carpeta de descargas
==================================================

Poné acá los archivos para que funcionen los botones de index.html:

  ca7riel-paco-modo-papota.apk   -> botón DESCARGAR PARA ANDROID
  ca7riel-paco-setup.exe         -> botón DESCARGAR PARA PC

Si un archivo no está, la página muestra "PRÓXIMAMENTE" y no manda a un 404.
También podés cambiar los enlaces por GitHub Releases: editá la constante
LINKS al final de index.html.

Android (con Capacitor, resumen):
  1) npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android
  2) npx cap init "MODO PAPOTA" "com.johnconnor.papota" --web-dir=.
  3) npx cap add android
  4) npx cap sync android
  5) Abrí android/ en Android Studio y generá el APK (Build > Build APK).
  El AndroidManifest necesita INTERNET y ACCESS_NETWORK_STATE, y la actividad
  con android:screenOrientation="landscape" y tema de pantalla completa.

PC (Electron, resumen):
  Ver la carpeta desktop/. Se arma con `npm i` y `npm run dist`.
