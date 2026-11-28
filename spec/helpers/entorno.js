// Se ejecuta una sola vez antes de todos los specs: base de pruebas (testdb) y servidor en el puerto 3001.
// Usa una base distinta a la de la app para no borrar las bicicletas reales.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const app = require('../../app');

let server;
global.BASE = 'http://127.0.0.1:3001';

beforeAll(async function () {
  await mongoose.connect('mongodb://127.0.0.1:27017/testdb');
  await Promise.all(Object.values(mongoose.models).map(function (m) { return m.init(); })); // crea los índices (unique, TTL)
  server = app.listen(3001);
});

afterEach(async function () {
  await Promise.all(Object.values(mongoose.models).map(function (m) { return m.deleteMany({}); }));
});

afterAll(async function () {
  await new Promise(function (resolve) { server.close(resolve); });
  await mongoose.disconnect();
});
