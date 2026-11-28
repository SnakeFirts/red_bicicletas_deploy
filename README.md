# Red de Bicicletas: OAuth, despliegue en Heroku y monitoreo

Aplicación Node.js + Express + MongoDB que muestra en un mapa de Tegucigalpa las bicicletas de una red. Continúa el proyecto [`red_bicicletas_auth`](https://github.com/SnakeFirts/red_bicicletas_auth) (que a su vez sigue a [`red_bicicletas_mongo`](https://github.com/SnakeFirts/red_bicicletas_mongo)) y le agrega:

- **Login con Google** (OAuth 2.0) en la web y **validación del token de Facebook** en la API.
- **Despliegue en Heroku** con **MongoDB Atlas** en producción y Mongo local en desarrollo.
- **Correo por SendGrid** en producción y por Ethereal en local.
- **Monitoreo con New Relic**.
Ya incluía: registro con verificación por correo, login con Passport (estrategia local), recuperación de contraseña y API REST protegida con JWT.

**Estado del despliegue:** el proyecto está preparado para Heroku y MongoDB Atlas (`Procfile`, variables de entorno y guía más abajo), pero en esta entrega **no se publicó**: se ejecuta y se prueba en local.

## Tecnologías

Node.js 22, Express 4, Pug, MongoDB (local y Atlas) y Mongoose, Passport (`passport-local`, `passport-google-oauth20`, `passport-facebook-token`), `express-session` con `connect-mongo`, `bcrypt`, `jsonwebtoken`, Nodemailer (Ethereal y SendGrid), New Relic, Helmet, `express-rate-limit`, Leaflet y OpenStreetMap, Jasmine, Postman, Heroku.

## Cómo correrlo

Requisitos: Node 22 y MongoDB corriendo en local (en macOS: `brew services start mongodb-community`).

```bash
git clone https://github.com/SnakeFirts/NOMBRE-DE-ESTE-REPO.git
cd NOMBRE-DE-ESTE-REPO
npm install
cp .env.example .env
```

Abre `.env` y completa `SESSION_SECRET` y `JWT_SECRET`. Cada uno debe ser distinto y de al menos 32 caracteres; se generan con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Después:

```bash
npm run seed        # crea un usuario demo ya verificado y 4 bicicletas; imprime la contraseña
npm run devstart    # http://localhost:3000   (o npm start)
npm test            # 62 tests; usan la base testdb, no tocan red_bicicletas
```

En local `MAIL_HOST` queda vacío: los correos se envían a una cuenta de prueba de [Ethereal](https://ethereal.email) y la consola imprime el link para abrirlos (`[mail] Vista previa del correo: ...`). Google, Facebook y New Relic son opcionales en local; sin sus variables esas opciones quedan desactivadas y la app funciona igual.

## Requisitos de la consigna y dónde está cada uno

| # | Requisito | Dónde |
|---|-----------|-------|
| 1 | App publicada en Heroku | **No desplegada en esta entrega.** Preparada: `Procfile`, `engines` y la guía [Despliegue en Heroku](#despliegue-en-heroku) |
| 2 | Usuario creado en Mongo, visto en Compass | Modelo en `models/usuario.js`; el usuario se ve en Compass sobre el Mongo local |
| 3 | Variables `NODE_ENV=production` y `MONGO_URI` (cadena de Mongo Atlas) | Se leen en `config/index.js`; documentadas en `.env.example` y en [Variables de entorno](#variables-de-entorno). Sin Atlas ni Heroku en esta entrega |
| 4 | Mongo local usado correctamente | `MONGO_URI` por defecto en `config/index.js` y `.env.example`; los tests usan `testdb` |
| 5 | Al desplegar en Heroku la app productiva usa Atlas | Preparado: en producción la app usa lo que diga `MONGO_URI`; `bin/www` imprime el host sin credenciales. No desplegado |
| 6 | En local los correos siguen saliendo por Ethereal | `config/mailer.js` (sin `MAIL_HOST` usa Ethereal) |
| 7 | En producción los correos salen por SendGrid | Preparado: `config/mailer.js` usa SMTP cuando hay `MAIL_HOST` (con `smtp.sendgrid.net` sale por SendGrid). No probado contra SendGrid real |
| 8 | Método `findOneOrCreateByGoogle` en el modelo de usuario | `models/usuario.js`; estrategia en `config/passport.js`; rutas en `routes/auth.js` |
| 9 | Validación del token de Facebook | `passport-facebook-token` en `config/passport.js`; ruta `POST /api/auth/facebook_token` |
| 10 | `require('newrelic')` en `app.js` | Primera línea de `app.js`; configuración en `newrelic.js` |

Del módulo anterior se mantienen: modelo `Usuario` y `Token`, email de bienvenida con link de verificación, vistas de login y recuperación, `serializeUser`/`deserializeUser`, redirección al login sin sesión y API de bicicletas con JWT.

## Rutas

**Web (sesión + Passport + CSRF)**

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/` | Mapa de bicicletas (protegida) |
| GET | `/bicicletas/datos` | Bicicletas en JSON para el mapa (protegida) |
| POST | `/bicicletas` | Agrega una bicicleta desde el mapa (protegida) |
| GET / POST | `/login`, `/registro` | Inicio de sesión y registro |
| GET | `/auth/google` | Redirige a Google para entrar (solo si hay credenciales de Google) |
| GET | `/auth/google/callback` | Vuelta de Google: crea o enlaza el usuario y abre la sesión |
| POST | `/logout` | Cierra la sesión |
| GET | `/token/confirmation/:token` | Verifica la cuenta desde el link del correo |
| GET / POST | `/token/resend` | Reenvía el correo de verificación |
| GET / POST | `/forgot-password` | Pide el link de recuperación |
| GET / POST | `/reset-password/:token` | Elige una nueva contraseña |

**API REST (JWT, sin cookies)**

| Método | Ruta | Respuestas |
|---|---|---|
| POST | `/api/auth/authenticate` | 200 con token · 400 · 401 · 403 (cuenta sin verificar) |
| POST | `/api/auth/facebook_token` | 200 con token propio · 401 (token de Facebook inválido) · 501 (Facebook sin configurar) |
| GET | `/api/bicicletas` | 200 · 401 |
| POST | `/api/bicicletas/create` | 201 · 400 · 409 (code repetido) |
| PUT | `/api/bicicletas/update` | 200 · 400 · 404 |
| DELETE | `/api/bicicletas/delete` | 204 · 404 |

El token se envía en el header `x-access-token` o como `Authorization: Bearer <token>`. Se obtiene con:

```json
POST /api/auth/authenticate
{ "email": "demo@example.com", "password": "..." }
```

En `postman/red_bicicletas_auth.postman_collection.json` hay una colección lista para importar. La petición 1 guarda el token en una variable que usan las demás; la 8 hace lo mismo a partir de un `access_token` de Facebook (se obtiene en el [Explorador de la API Graph](https://developers.facebook.com/tools/explorer/)).

## Variables de entorno

| Variable | Local | Heroku (Config Vars) |
|---|---|---|
| `NODE_ENV` | `development` | `production` |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/red_bicicletas` | cadena `mongodb+srv://...` de Atlas |
| `BASE_URL` | `http://localhost:3000` | `https://TU-APP.herokuapp.com` |
| `SESSION_SECRET`, `JWT_SECRET` | 32+ caracteres (o se genera uno temporal) | 32+ caracteres, **obligatorios**: sin ellos la app no arranca |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | vacíos (usa Ethereal) | los de SendGrid |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | opcionales | credenciales OAuth de Google |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | opcionales | credenciales de la app de Facebook |
| `NEW_RELIC_LICENSE_KEY`, `NEW_RELIC_APP_NAME` | no se usan (agente apagado) | licencia y nombre en New Relic |

## Despliegue en Heroku

1. **MongoDB Atlas.** Crear un cluster, un usuario de base de datos y, en *Network Access*, permitir `0.0.0.0/0` (Heroku no tiene IP fija). Copiar la cadena de conexión y poner el nombre de la base antes del `?`, por ejemplo `.../red_bicicletas?retryWrites=true&w=majority`.
2. **Crear la app** (con la CLI de Heroku o desde el panel):
```bash
heroku login
heroku create nombre-de-tu-app
```
3. **Config Vars** (panel: *Settings → Reveal Config Vars*; o por CLI):
```bash
heroku config:set NODE_ENV=production \
  MONGO_URI="mongodb+srv://USUARIO:CLAVE@cluster.mongodb.net/red_bicicletas?retryWrites=true&w=majority" \
  BASE_URL=https://nombre-de-tu-app.herokuapp.com \
  SESSION_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))") \
  JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
```
4. **Desplegar.** Opción A, por CLI: `git push heroku main`. Opción B, desde GitHub: en la pestaña *Deploy* de la app, *Connect to GitHub*, elegir este repositorio y *Deploy Branch* (se puede activar el despliegue automático).
5. **Cargar datos de ejemplo** (opcional): `heroku run npm run seed`.
6. **Ver los logs**: `heroku logs --tail`. Debe aparecer `Conectado a MongoDB: mongodb+srv://***@cluster...`.
Heroku define `PORT` por su cuenta y el proyecto ya lo lee. En producción la app confía en el proxy de Heroku (`trust proxy`) y marca la cookie de sesión como `secure`.

### Correo por SendGrid

En SendGrid: crear una API key con permiso *Mail Send* y verificar un remitente (*Sender Authentication*). Después:

```bash
heroku config:set MAIL_HOST=smtp.sendgrid.net MAIL_PORT=587 MAIL_USER=apikey \
  MAIL_PASS="<API key>" MAIL_FROM="Red de Bicicletas <correo-verificado@ejemplo.com>"
```

No hay código específico de SendGrid: `config/mailer.js` usa SMTP cuando existe `MAIL_HOST` y Ethereal cuando no. Para comprobarlo, se registra un usuario con un email propio en la app publicada y llega el correo de verificación.

### Login con Google

1. En [Google Cloud Console](https://console.cloud.google.com/) → *APIs y servicios* → *Pantalla de consentimiento de OAuth* (tipo externo; mientras esté en modo prueba hay que agregar los correos que van a entrar).
2. *Credenciales* → *Crear credenciales* → *ID de cliente de OAuth* (aplicación web). En *URI de redireccionamiento autorizados* agregar **las dos**: `http://localhost:3000/auth/google/callback` y `https://nombre-de-tu-app.herokuapp.com/auth/google/callback`.
3. Guardar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env` y en las Config Vars. Con ellos, el login muestra el botón *Continuar con Google*.
`Usuario.findOneOrCreateByGoogle(profile)` busca por `googleId`; si no existe lo enlaza con una cuenta del mismo email y, si tampoco hay, crea una ya verificada y sin contraseña. Si la cuenta local del mismo email nunca se había verificado, se le borra la contraseña al enlazarla: pudo registrarla otra persona.

### Token de Facebook en la API

`POST /api/auth/facebook_token` con `{ "access_token": "..." }`. La estrategia `passport-facebook-token` le pregunta el perfil a Facebook con ese token; si Facebook lo rechaza responde 401, y si lo acepta se busca o crea el usuario (`findOneOrCreateByFacebook`) y se devuelve un JWT propio, que sirve para el resto de la API. Se necesitan `FACEBOOK_APP_ID` y `FACEBOOK_APP_SECRET` de una app creada en [Meta for Developers](https://developers.facebook.com/).

### Monitoreo con New Relic

`require('newrelic')` es la primera línea de `app.js` (tiene que cargarse antes que el resto para poder instrumentarlo). `newrelic.js` solo activa el agente con `NODE_ENV=production`, lee la licencia de `NEW_RELIC_LICENSE_KEY` y no envía las cabeceras con cookies ni tokens. En producción sin licencia el agente se apaga solo y deja un error en el log; la app sigue funcionando.

## Estructura

```
app.js                 New Relic, middlewares, sesión, Passport y rutas
Procfile               Comando de arranque en Heroku
newrelic.js            Configuración del agente de New Relic
bin/www                Conexión a MongoDB (local o Atlas) y arranque del servidor
config/                Variables de entorno, Passport (local, Google, Facebook) y envío de correo
middleware/            loggedIn y validarJWT, CSRF y límites de intentos
models/                Usuario, Token y Bicicleta
controllers/           Lógica web; controllers/api/ para la API
routes/                Rutas web; routes/api/ para la API
views/ y public/       Vistas Pug, estilos y JavaScript del mapa
scripts/seed.js        Datos de ejemplo
spec/                  Tests de modelos, API y flujo web
postman/               Colección de Postman
```

## Decisiones de diseño

- **Web y API separadas.** La web usa sesiones y la API usa JWT sin cookies. Por eso el mapa ya no consulta `/api/bicicletas`: obtiene sus datos de `/bicicletas/datos`, que se protege con la sesión.
- **Contraseñas con bcrypt.** Se hashean en un hook `pre('save')` y solo cuando el campo cambia, para no hashear un hash en cada `save()`. El máximo es de 72 caracteres, que es el límite de bcrypt.
- **Tokens de recuperación hasheados.** En la base se guarda el sha256 del token, con una hora de vida; el token en claro solo existe en el correo. El token de verificación vence a las 12 horas con un índice TTL de Mongo.
- **Sin enumeración de usuarios.** Registro, reenvío y recuperación responden lo mismo exista o no el email, y el login hace una comparación bcrypt de relleno cuando el email no existe, para que el tiempo de respuesta no delate cuentas registradas.
- **JWT.** El algoritmo HS256 se fija al firmar y al verificar, el token expira en una hora y en cada petición se comprueba que el usuario siga existiendo y verificado.
- **Entrada tipada en el login de la API.** Solo acepta texto, lo que evita inyección NoSQL del tipo `{"email": {"$ne": null}}`; hay un test para esto.
- **CSRF y sesiones.** Los formularios llevan un token CSRF guardado en la sesión, el cierre de sesión es por POST y la cookie es `httpOnly` y `sameSite=lax`. La redirección posterior al login solo acepta rutas internas.
- **Helmet y CSP estricta.** Leaflet se sirve desde `node_modules` en lugar de un CDN, así que scripts y estilos solo se permiten desde el propio servidor.
- **Límite de intentos** en login, en la autenticación de la API y en los envíos de correo.
- **Validaciones en Bicicleta.** El `code` es entero y único, y la ubicación debe ser una latitud y longitud válidas. Se quitó el índice `2dsphere` de `ubicacion`: guardaba `[latitud, longitud]` pero ese índice espera `[longitud, latitud]` y no se usaba.
- **Login social sin romper lo anterior.** `password` solo es obligatorio si la cuenta no tiene `googleId` ni `facebookId`, y `validPassword` devuelve `false` en cuentas sin contraseña. Las estrategias de Google y Facebook se registran solo si hay credenciales, y sus rutas responden 404 o 501 si no.
- **OAuth con `state`.** La estrategia de Google usa `state: true`, un valor aleatorio guardado en la sesión que protege el callback contra CSRF.
- **Configuración centralizada** en `config/index.js`. En producción los secretos son obligatorios; en desarrollo se genera uno temporal y se avisa por consola.
## Problemas que aparecieron

- **`MongoStore.create is not a function`.** La versión 6 de `connect-mongo` exporta la clase con nombre. Hubo que cambiar `require('connect-mongo')` por `const { MongoStore } = require('connect-mongo')`. Los tests no lo detectaron porque en modo test las sesiones usan memoria en vez de MongoDB.
- **Mosaicos del mapa bloqueados (403).** OpenStreetMap exige la cabecera `Referer` y Helmet, por defecto, la elimina con `Referrer-Policy: no-referrer`. Se resolvió con `strict-origin-when-cross-origin`.
- **Después de iniciar sesión se mostraba JSON.** Al escribir `/bicicletas/datos` sin sesión, la app guardaba esa URL como destino y volvía allí tras el login. Esa ruta ya no se recuerda como destino.
- **El mapa dejaba de cargar con JWT.** El mapa llamaba a `/api/bicicletas`, que ahora exige token. Se movió a una ruta propia con sesión.
- **La URI de Mongo ya no se imprime completa.** En Atlas lleva usuario y contraseña; `bin/www` oculta esa parte antes de escribir en el log.
- **Al borrar la contraseña de una cuenta enlazada, bcrypt fallaba** (`data and salt arguments required`): el hook `pre('save')` intentaba hashear `undefined`. Lo encontró el test de enlace de cuentas; ahora solo hashea si hay contraseña.
## Tests

```bash
npm test
```

62 tests con Jasmine. Cubren los modelos (hash, validaciones, índices únicos, vencimiento de tokens), la API (autenticación, JWT, CRUD, códigos de estado) y el flujo web completo: acceso sin sesión, login correcto e incorrecto, CSRF, registro, verificación por correo, recuperación de contraseña y cierre de sesión. Los nuevos cubren `findOneOrCreateByGoogle` y `findOneOrCreateByFacebook` (cuenta nueva, reutilizada, enlazada, sin email), la ruta de Google y `POST /api/auth/facebook_token`. Google y Facebook no se llaman en los tests: sus estrategias se reemplazan por falsas para probar nuestro código sin salir a internet. Usan la base `testdb`, separada de `red_bicicletas`.
