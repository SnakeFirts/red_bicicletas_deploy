const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookTokenStrategy = require('passport-facebook-token');
const config = require('./index');
const Usuario = require('../models/usuario');

// Hash de relleno: si el email no existe igual se hace una comparación bcrypt,
// para que el tiempo de respuesta no delate qué emails están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-para-igualar-tiempos', 10);

passport.use(new LocalStrategy({ usernameField: 'email' }, async function (email, password, done) {
  try {
    const usuario = await Usuario.findOne({ email: String(email).trim().toLowerCase() });
    const passwordOk = usuario
      ? await usuario.validPassword(String(password))
      : (await bcrypt.compare(String(password), HASH_RELLENO), false);

    if (!usuario || !passwordOk) {
      return done(null, false, { message: 'Email o contraseña incorrectos.' });
    }
    if (!usuario.verificado) {
      return done(null, false, { message: 'Tu cuenta aún no está verificada. Revisa el correo de bienvenida.', noVerificado: true });
    }
    return done(null, usuario);
  } catch (err) {
    return done(err);
  }
}));

// ---------- Google (web, flujo OAuth con redirección) ----------
// Solo se registra si hay credenciales: sin ellas la app corre igual y el botón no aparece.
if (config.google.clientId && config.google.clientSecret) {
  passport.use(new GoogleStrategy({
    clientID: config.google.clientId,
    clientSecret: config.google.clientSecret,
    callbackURL: config.baseUrl + '/auth/google/callback',
    state: true // valor aleatorio en la sesión: protege el callback contra CSRF
  }, async function (accessToken, refreshToken, profile, done) {
    try {
      done(null, await Usuario.findOneOrCreateByGoogle(profile));
    } catch (err) {
      done(null, false, { message: err.message });
    }
  }));
}

// ---------- Facebook (API: valida el access_token que manda el cliente) ----------
if (config.facebook.appId && config.facebook.appSecret) {
  passport.use(new FacebookTokenStrategy({
    clientID: config.facebook.appId,
    clientSecret: config.facebook.appSecret,
    fbGraphVersion: config.facebook.graphVersion
  }, async function (accessToken, refreshToken, profile, done) {
    try {
      done(null, await Usuario.findOneOrCreateByFacebook(profile));
    } catch (err) {
      done(null, false, { message: err.message });
    }
  }));
}

// ¿Está registrada esta estrategia? (las rutas sociales responden 404/501 si no)
passport.tieneEstrategia = function (nombre) {
  return !!passport._strategy(nombre);
};

// Qué se guarda en la sesión: solo el id del usuario.
passport.serializeUser(function (usuario, done) {
  done(null, usuario.id);
});

// En cada request, con ese id se vuelve a cargar el usuario (queda en req.user).
passport.deserializeUser(function (id, done) {
  Usuario.findById(id).select('-password -passwordResetToken')
    .then(function (usuario) { done(null, usuario || false); })
    .catch(done);
});

module.exports = passport;
