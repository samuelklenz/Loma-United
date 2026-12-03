# La Loma United – web + app de administración

- **Web pública (solo lectura):** `https://TU-SITIO.onrender.com/`
- **App de administración (con usuario y contraseña):** `https://TU-SITIO.onrender.com/admin`
  - Usuario = nombre del jugador (Edufi, Heredia, Serra, Juli, Porte, Samuelillo, Moyacanito, P. Gómez, Navas Jr., Sierra Jr.)
  - Contraseña = la misma que el usuario (no importan mayúsculas, tildes ni puntos: `edufi`, `Edufi`, `pgomez`...)
  - Se instala en el móvil con "Añadir a pantalla de inicio" desde `/admin`.

## Subir a Render
1. Sube **todo el contenido de esta carpeta** a un repositorio de GitHub.
2. En render.com: New → Web Service → elige el repositorio.
   - Runtime: Node · Build Command: (vacío) · Start Command: `node server.js`
3. En Environment añade `SECRET` con un texto largo y aleatorio.
4. Create Web Service.

## Guardar los datos (IMPORTANTE)
Render gratis NO conserva archivos: cada reinicio o despliegue borra los resultados. Dos opciones:
- **Disco persistente de Render** (plan de pago): añade un Disk montado en `/data` y la variable `DATA_DIR=/data`.
- **Upstash Redis (tiene plan gratuito):** crea una base en upstash.com y pon `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`. (Esta opción no la he podido probar desde aquí.)

## Cambiar contraseñas (recomendado)
Variable `PASSWORDS` con este formato (clave = nombre en minúsculas, sin tildes ni símbolos):
`{"edufi":"UnaClaveLarga123","serra":"OtraClave456"}`
El jugador que tenga contraseña propia deja de poder entrar con su nombre.
