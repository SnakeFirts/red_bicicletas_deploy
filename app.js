// New Relic debe ser lo PRIMERO que se carga para poder instrumentar el resto de los módulos.
// Solo está activo en producción (ver newrelic.js).
require('newrelic');
const config = require('./config');
const createError = require('http-errors');
const express = require('express');
const path = require('path');
const logger = require('morgan');
const helmet = require('helmet');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const passport = require('./config/passport');
const csrf = require('./middleware/csrf');
const { validarJWT } = require('./middleware/auth');

const app = express();

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');
app.disable('x-powered-by');
if (config.esProd) app.set('trust proxy', 1);

if (!config.esTest) app.use(logger('dev'));

// Cabeceras de seguridad. Leaflet se sirve desde node_modules (sin CDN), así que
// los scripts y estilos pueden ser solo 'self'; únicamente se permiten las imágenes del mapa (OSM).
app.use(helmet({
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://*.tile.openstreetmap.org'],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: config.esProd ? [] : null
    }
  }
}));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist')));

// ---------- API REST: sin sesiones ni cookies, protegida con JWT ----------
app.use('/api/auth', require('./routes/api/auth'));
app.use('/api/bicicletas', validarJWT, require('./routes/api/bicicletas'));

// ---------- Web: sesión + Passport + CSRF ----------
app.use(session({
  name: 'rb.sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: config.esTest ? undefined : MongoStore.create({ mongoUrl: config.mongoUri }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: config.esProd, maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(passport.initialize());
app.use(passport.session());
app.use(csrf);

// Variables disponibles en todas las vistas + mensajes flash de un solo uso.
app.use(function (req, res, next) {
  res.locals.nombreApp = config.nombreApp;
  res.locals.usuario = req.user;
  res.locals.googleActivo = passport.tieneEstrategia('google');
  res.locals.flash = req.session.flash;
  delete req.session.flash;
  next();
});

app.use('/', require('./routes/auth'));
app.use('/', require('./routes/index'));

app.use(function (req, res, next) {
  next(createError(404, 'Página no encontrada'));
});

app.use(function (err, req, res, next) {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  const pideJson = req.originalUrl.startsWith('/api/') || (req.get('accept') || '').includes('application/json');
  if (pideJson) return res.status(status).json({ status: 'error', message: status === 500 ? 'Error interno.' : err.message });
  res.status(status).render('error', {
    title: 'Error ' + status,
    status,
    message: status === 500 ? 'Algo salió mal de nuestro lado.' : err.message,
    detalle: config.esProd || status !== 500 ? null : err.stack
  });
});

module.exports = app;
