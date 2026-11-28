const jwt = require('jsonwebtoken');
const config = require('../config');
const Usuario = require('../models/usuario');

// --- Web (sesión + Passport) ---
// Si no hay sesión: se recuerda a dónde iba y se redirige al login.
function loggedIn(req, res, next) {
  if (req.isAuthenticated()) return next();
  // Peticiones fetch del mapa: responden 401 en JSON en vez de redirigir.
  if ((req.get('accept') || '').includes('application/json')) {
    return res.status(401).json({ status: 'error', message: 'Sesión expirada.' });
  }
  if (req.method === 'GET' && !req.originalUrl.startsWith('/bicicletas/datos')) {
    req.session.volverA = req.originalUrl;
  }
  req.session.flash = { tipo: 'aviso', texto: 'Inicia sesión para continuar.' };
  res.redirect('/login');
}

// --- API (JWT) ---
function extraerToken(req) {
  const auth = req.get('authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return req.get('x-access-token');
}

async function validarJWT(req, res, next) {
  const token = extraerToken(req);
  if (!token) {
    return res.status(401).json({ status: 'error', message: 'No autenticado: falta el token (header x-access-token o Authorization: Bearer).' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const usuario = await Usuario.findById(payload.sub).select('verificado');
    if (!usuario || !usuario.verificado) {
      return res.status(401).json({ status: 'error', message: 'Token válido pero el usuario ya no tiene acceso.' });
    }
    req.userId = payload.sub;
    next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'El token expiró, vuelve a autenticarte.' : 'Token inválido.';
    res.status(401).json({ status: 'error', message });
  }
}

module.exports = { loggedIn, validarJWT };
