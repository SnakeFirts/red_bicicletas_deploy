const jwt = require('jsonwebtoken');
const passport = require('passport');
const config = require('../../config');
const Usuario = require('../../models/usuario');

function responderConToken(res, usuario) {
  const token = jwt.sign({ sub: usuario.id }, config.jwtSecret, {
    algorithm: 'HS256', expiresIn: config.jwtExpiraSegundos
  });
  res.status(200).json({
    status: 'success',
    token,
    expiresIn: config.jwtExpiraSegundos,
    usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email }
  });
}

// POST /api/auth/authenticate  { email, password }  ->  { token }
exports.authenticate = async function (req, res) {
  const { email, password } = req.body || {};
  // Solo strings: evita inyección NoSQL del tipo {"email": {"$ne": null}}.
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ status: 'error', message: 'email y password son obligatorios (texto).' });
  }
  try {
    const usuario = await Usuario.findOne({ email: email.trim().toLowerCase() });
    if (!usuario || !(await usuario.validPassword(password))) {
      return res.status(401).json({ status: 'error', message: 'Credenciales inválidas.' });
    }
    if (!usuario.verificado) {
      return res.status(403).json({ status: 'error', message: 'Cuenta no verificada. Revisa tu correo.' });
    }
    responderConToken(res, usuario);
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Error interno.' });
  }
};

// POST /api/auth/facebook_token  { access_token }  ->  { token }
// Facebook valida el access_token (passport-facebook-token consulta el Graph API);
// si es válido se busca o crea el usuario y se entrega un JWT propio, igual que en /authenticate.
exports.facebookToken = function (req, res, next) {
  if (!passport.tieneEstrategia('facebook-token')) {
    return res.status(501).json({ status: 'error', message: 'El login con Facebook no está configurado.' });
  }
  passport.authenticate('facebook-token', { session: false }, function (err, usuario, info) {
    if (err) {
      // Token inválido o vencido: Facebook responde con error al consultar el perfil.
      return res.status(401).json({ status: 'error', message: 'Token de Facebook inválido.' });
    }
    if (!usuario) {
      return res.status(401).json({ status: 'error', message: (info && info.message) || 'No autenticado con Facebook.' });
    }
    responderConToken(res, usuario);
  })(req, res, next);
};
