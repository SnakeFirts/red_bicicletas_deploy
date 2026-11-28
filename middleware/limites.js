// Limitadores de intentos contra fuerza bruta (se desactivan en los tests).
const rateLimit = require('express-rate-limit');
const config = require('../config');

function limitador(max, minutos, mensaje) {
  return rateLimit({
    windowMs: minutos * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
    skip: () => config.esTest,
    handler: function (req, res) {
      if (req.originalUrl.startsWith('/api/')) return res.status(429).json({ status: 'error', message: mensaje });
      req.session.flash = { tipo: 'error', texto: mensaje };
      res.redirect(req.originalUrl.split('?')[0]);
    }
  });
}

module.exports = {
  login: limitador(10, 15, 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'),
  correos: limitador(5, 15, 'Demasiadas solicitudes de correo. Espera unos minutos.')
};
