const passport = require('passport');
const createError = require('http-errors');
const config = require('../config');
const Usuario = require('../models/usuario');
const Token = require('../models/token');
const { enviarCorreo } = require('../config/mailer');

const esc = function (t) {
  return String(t).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

// Solo se permite volver a rutas internas (evita open redirect).
function destinoSeguro(ruta) {
  return typeof ruta === 'string' && ruta.startsWith('/') && !ruta.startsWith('//') ? ruta : '/';
}

function validarPassword(password, confirmacion) {
  if (typeof password !== 'string' || password.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (password.length > 72) return 'La contraseña no puede superar 72 caracteres.';
  if (password !== confirmacion) return 'Las contraseñas no coinciden.';
  return null;
}

// ---------- Correos ----------
async function enviarBienvenida(usuario) {
  const token = await Token.crearPara(usuario);
  const link = config.baseUrl + '/token/confirmation/' + token.token;
  await enviarCorreo({
    to: usuario.email,
    subject: 'Bienvenido a ' + config.nombreApp + ': verifica tu cuenta',
    text: 'Hola ' + usuario.nombre + ',\n\nGracias por registrarte. Verifica tu cuenta entrando a este link (vale 12 horas):\n' + link + '\n',
    html: '<p>Hola <b>' + esc(usuario.nombre) + '</b>,</p><p>Gracias por registrarte en ' + esc(config.nombreApp) +
      '. Verifica tu cuenta con este link (vale 12 horas):</p><p><a href="' + link + '">Verificar mi cuenta</a></p>' +
      '<p style="color:#666">Si el botón no funciona, copia esta dirección en el navegador:<br>' + link + '</p>'
  });
}

async function enviarRecuperacion(usuario, token) {
  const link = config.baseUrl + '/reset-password/' + token;
  await enviarCorreo({
    to: usuario.email,
    subject: config.nombreApp + ': recuperación de contraseña',
    text: 'Hola ' + usuario.nombre + ',\n\nPara elegir una nueva contraseña entra a (vale 1 hora):\n' + link + '\n\nSi no lo pediste, ignora este correo.\n',
    html: '<p>Hola <b>' + esc(usuario.nombre) + '</b>,</p><p>Para elegir una nueva contraseña usa este link (vale 1 hora):</p>' +
      '<p><a href="' + link + '">Cambiar mi contraseña</a></p><p style="color:#666">Si no lo pediste, ignora este correo.</p>'
  });
}

// ---------- Login / logout ----------
exports.loginForm = function (req, res) {
  if (req.isAuthenticated()) return res.redirect('/');
  res.render('login', { title: 'Iniciar sesión' });
};

exports.login = function (req, res, next) {
  const destino = destinoSeguro(req.session.volverA);
  passport.authenticate('local', function (err, usuario, info) {
    if (err) return next(err);
    if (!usuario) {
      return res.status(401).render('login', {
        title: 'Iniciar sesión', error: info.message, email: req.body.email, noVerificado: !!info.noVerificado
      });
    }
    req.logIn(usuario, function (err) {
      if (err) return next(err);
      res.redirect(destino);
    });
  })(req, res, next);
};

// ---------- Google ----------
// Si la estrategia no está configurada (faltan credenciales) las rutas no existen: 404.
exports.requiereGoogle = function (req, res, next) {
  if (!passport.tieneEstrategia('google')) return next(createError(404, 'Página no encontrada'));
  next();
};

exports.google = passport.authenticate('google', { scope: ['profile', 'email'] });

exports.googleCallback = function (req, res, next) {
  const destino = destinoSeguro(req.session.volverA);
  passport.authenticate('google', function (err, usuario, info) {
    if (err || !usuario) {
      // Por ejemplo: el usuario canceló en Google o su email no está verificado.
      if (err) console.error('[google]', err.message);
      req.session.flash = { tipo: 'error', texto: (info && info.message) || 'No se pudo iniciar sesión con Google.' };
      return res.redirect('/login');
    }
    req.logIn(usuario, function (err) {
      if (err) return next(err);
      res.redirect(destino);
    });
  })(req, res, next);
};

exports.logout = function (req, res, next) {
  req.logout(function (err) {
    if (err) return next(err);
    res.redirect('/login');
  });
};

// ---------- Registro y verificación ----------
exports.registroForm = function (req, res) {
  res.render('registro', { title: 'Crear cuenta' });
};

exports.registro = async function (req, res, next) {
  const { nombre, email, password, confirmacion } = req.body;
  const errores = [];
  if (typeof nombre !== 'string' || !nombre.trim()) errores.push('El nombre es obligatorio.');
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errores.push('Ingresa un email válido.');
  const errPass = validarPassword(password, confirmacion);
  if (errPass) errores.push(errPass);
  if (errores.length) {
    return res.status(400).render('registro', { title: 'Crear cuenta', errores, nombre, email });
  }
  try {
    const existente = await Usuario.findOne({ email: email.trim().toLowerCase() });
    if (!existente) {
      const usuario = await Usuario.create({ nombre, email, password });
      await enviarBienvenida(usuario);
    } else if (!existente.verificado) {
      await enviarBienvenida(existente); // cuenta sin verificar: se reenvía el link
    }
    // Respuesta idéntica exista o no el email: no se revela qué correos están registrados.
    res.render('mensaje', {
      title: 'Revisa tu correo', icono: '✉', encabezado: 'Revisa tu correo',
      texto: 'Si el email puede registrarse, te enviamos un link de verificación. Vale 12 horas.',
      enlace: { href: '/login', texto: 'Ir a iniciar sesión' }
    });
  } catch (err) { next(err); }
};

exports.confirmar = async function (req, res, next) {
  try {
    const token = await Token.findOne({ token: String(req.params.token) });
    if (!token) {
      return res.status(400).render('mensaje', {
        title: 'Link inválido', icono: '⚠', encabezado: 'Link inválido o vencido',
        texto: 'Pide un nuevo link de verificación.', enlace: { href: '/token/resend', texto: 'Reenviar verificación' }
      });
    }
    await Usuario.updateOne({ _id: token._userId }, { verificado: true });
    await Token.deleteMany({ _userId: token._userId });
    req.session.flash = { tipo: 'ok', texto: 'Cuenta verificada. Ya puedes iniciar sesión.' };
    res.redirect('/login');
  } catch (err) { next(err); }
};

exports.reenviarForm = function (req, res) {
  res.render('email-form', {
    title: 'Reenviar verificación', encabezado: 'Reenviar verificación',
    texto: 'Escribe tu email y te mandamos un link nuevo.', accion: '/token/resend', boton: 'Reenviar link'
  });
};

exports.reenviar = async function (req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const usuario = email && await Usuario.findOne({ email });
    if (usuario && !usuario.verificado) await enviarBienvenida(usuario);
    res.render('mensaje', {
      title: 'Revisa tu correo', icono: '✉', encabezado: 'Revisa tu correo',
      texto: 'Si el email corresponde a una cuenta sin verificar, te enviamos un link nuevo.',
      enlace: { href: '/login', texto: 'Volver al login' }
    });
  } catch (err) { next(err); }
};

// ---------- Recuperar contraseña ----------
exports.olvideForm = function (req, res) {
  res.render('email-form', {
    title: 'Recuperar contraseña', encabezado: 'Recuperar contraseña',
    texto: 'Te enviaremos un link para elegir una nueva contraseña.', accion: '/forgot-password', boton: 'Enviar link'
  });
};

exports.olvide = async function (req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const usuario = email && await Usuario.findOne({ email });
    if (usuario) {
      const token = usuario.generarTokenRecuperacion();
      await usuario.save();
      await enviarRecuperacion(usuario, token);
    }
    res.render('mensaje', {
      title: 'Revisa tu correo', icono: '✉', encabezado: 'Revisa tu correo',
      texto: 'Si el email está registrado, te enviamos un link para cambiar la contraseña. Vale 1 hora.',
      enlace: { href: '/login', texto: 'Volver al login' }
    });
  } catch (err) { next(err); }
};

exports.resetForm = async function (req, res, next) {
  try {
    const usuario = await Usuario.porTokenRecuperacion(req.params.token);
    if (!usuario) {
      return res.status(400).render('mensaje', {
        title: 'Link vencido', icono: '⚠', encabezado: 'Link inválido o vencido',
        texto: 'Pide un nuevo link de recuperación.', enlace: { href: '/forgot-password', texto: 'Recuperar contraseña' }
      });
    }
    res.render('reset', { title: 'Nueva contraseña', token: req.params.token });
  } catch (err) { next(err); }
};

exports.reset = async function (req, res, next) {
  try {
    const usuario = await Usuario.porTokenRecuperacion(req.params.token);
    if (!usuario) {
      return res.status(400).render('mensaje', {
        title: 'Link vencido', icono: '⚠', encabezado: 'Link inválido o vencido',
        texto: 'Pide un nuevo link de recuperación.', enlace: { href: '/forgot-password', texto: 'Recuperar contraseña' }
      });
    }
    const errPass = validarPassword(req.body.password, req.body.confirmacion);
    if (errPass) {
      return res.status(400).render('reset', { title: 'Nueva contraseña', token: req.params.token, error: errPass });
    }
    usuario.password = req.body.password;
    usuario.passwordResetToken = undefined;
    usuario.passwordResetTokenExpires = undefined;
    usuario.verificado = true; // recibir el link por correo demuestra que el email es suyo
    await usuario.save();
    req.session.flash = { tipo: 'ok', texto: 'Contraseña actualizada. Inicia sesión con la nueva.' };
    res.redirect('/login');
  } catch (err) { next(err); }
};
