// Toda la configuración sale de aquí. El resto del código nunca lee process.env directamente.
require('dotenv').config({ quiet: true });
const crypto = require('crypto');

const env = process.env.NODE_ENV || 'development';
const esProd = env === 'production';
const esTest = env === 'test';

// En producción los secretos son obligatorios. En desarrollo se genera uno temporal
// (las sesiones y los tokens dejan de valer al reiniciar) y se avisa por consola.
function secreto(nombre) {
  const valor = process.env[nombre];
  if (valor && valor.length >= 32) return valor;
  if (esProd) throw new Error(nombre + ' es obligatorio en producción (mínimo 32 caracteres)');
  if (!esTest) console.warn('[config] ' + nombre + ' no definido: usando uno temporal para esta ejecución');
  return crypto.randomBytes(32).toString('hex');
}

const port = parseInt(process.env.PORT, 10) || 3000;

module.exports = {
  env, esProd, esTest, port,
  nombreApp: process.env.NOMBRE_APP || 'Red de Bicicletas',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/red_bicicletas',
  baseUrl: (process.env.BASE_URL || 'http://localhost:' + port).replace(/\/$/, ''),
  sessionSecret: secreto('SESSION_SECRET'),
  jwtSecret: secreto('JWT_SECRET'),
  jwtExpiraSegundos: 60 * 60,
  // Login social. Si faltan las credenciales, esa opción simplemente queda desactivada.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET
  },
  facebook: {
    appId: process.env.FACEBOOK_APP_ID,
    appSecret: process.env.FACEBOOK_APP_SECRET,
    graphVersion: process.env.FACEBOOK_GRAPH_VERSION || 'v21.0'
  },
  mail: {
    host: process.env.MAIL_HOST,
    port: parseInt(process.env.MAIL_PORT, 10) || 587,
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
    from: process.env.MAIL_FROM || 'Red de Bicicletas <no-reply@redbicicletas.test>'
  }
};
