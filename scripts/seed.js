// Carga datos de ejemplo: un usuario ya verificado y algunas bicicletas en Tegucigalpa.
//   npm run seed                      -> demo@example.com con una contraseña aleatoria (se imprime)
//   SEED_EMAIL=yo@x.com SEED_PASSWORD=mi-clave-larga npm run seed
const crypto = require('crypto');
const mongoose = require('mongoose');
const config = require('../config');
const Usuario = require('../models/usuario');
const Bicicleta = require('../models/bicicleta');

const BICIS = [
  [1, 'rojo', 'urbana', [14.0723, -87.1921]],
  [2, 'azul', 'montaña', [14.0845, -87.2064]],
  [3, 'verde', 'eléctrica', [14.0612, -87.1815]],
  [4, 'negro', 'ruta', [14.0958, -87.1760]]
];

(async function () {
  await mongoose.connect(config.mongoUri);
  const email = (process.env.SEED_EMAIL || 'demo@example.com').toLowerCase();
  const password = process.env.SEED_PASSWORD || crypto.randomBytes(9).toString('base64url');

  let usuario = await Usuario.findOne({ email });
  if (usuario) {
    usuario.password = password;
    usuario.verificado = true;
  } else {
    usuario = new Usuario({ nombre: 'Usuario demo', email, password, verificado: true });
  }
  await usuario.save();

  for (const [code, color, modelo, ubicacion] of BICIS) {
    await Bicicleta.updateOne({ code }, { code, color, modelo, ubicacion }, { upsert: true });
  }
  console.log('Listo. Entra con:\n  email:    ' + email + '\n  password: ' + password);
  await mongoose.disconnect();
})().catch(function (err) { console.error(err); process.exit(1); });
