// Protección CSRF para los formularios web (la API con JWT no la necesita: no usa cookies).
// El token vive en la sesión; los formularios lo mandan en el campo oculto _csrf
// y el JS del mapa en el header x-csrf-token.
const crypto = require('crypto');
const createError = require('http-errors');

module.exports = function csrf(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const enviado = Buffer.from(String((req.body && req.body._csrf) || req.get('x-csrf-token') || ''));
  const esperado = Buffer.from(req.session.csrf);
  if (enviado.length === esperado.length && crypto.timingSafeEqual(enviado, esperado)) return next();
  next(createError(403, 'Token CSRF inválido o ausente'));
};
