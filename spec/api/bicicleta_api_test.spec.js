const Bicicleta = require('../../models/bicicleta');
const { obtenerToken } = require('../support/utils');
const base = BASE + '/api/bicicletas';

describe('API /api/bicicletas (protegida con JWT)', function () {
  let h; // headers con token

  beforeEach(async function () {
    h = { 'Content-Type': 'application/json', 'x-access-token': await obtenerToken() };
  });

  describe('sin autenticarse', function () {
    it('sin token devuelve 401 con mensaje de error', async function () {
      const res = await fetch(base);
      expect(res.status).toBe(401);
      expect((await res.json()).status).toBe('error');
    });

    it('con un token inventado devuelve 401', async function () {
      const res = await fetch(base, { headers: { 'x-access-token': 'abc.def.ghi' } });
      expect(res.status).toBe(401);
    });

    it('acepta también Authorization: Bearer', async function () {
      const res = await fetch(base, { headers: { Authorization: 'Bearer ' + h['x-access-token'] } });
      expect(res.status).toBe(200);
    });
  });

  describe('GET /', function () {
    it('devuelve la lista vacía y luego las bicis guardadas', async function () {
      let body = await (await fetch(base, { headers: h })).json();
      expect(body.bicicletas.length).toBe(0);

      await Bicicleta.add(Bicicleta.createInstance(1, 'rojo', 'urbana', [14.07, -87.19]));
      body = await (await fetch(base, { headers: h })).json();
      expect(body.bicicletas.length).toBe(1);
      expect(body.bicicletas[0].color).toBe('rojo');
    });
  });

  describe('POST /create', function () {
    const datos = { code: 10, color: 'rojo', modelo: 'urbana', lat: 14.07, lng: -87.19 };
    const crear = function (cuerpo) { return fetch(base + '/create', { method: 'POST', headers: h, body: JSON.stringify(cuerpo) }); };

    it('devuelve 201 y guarda la bici', async function () {
      expect((await crear(datos)).status).toBe(201);
      const bici = await Bicicleta.findByCode(10);
      expect(bici.modelo).toBe('urbana');
      expect(bici.ubicacion[1]).toBe(-87.19);
    });

    it('devuelve 400 si los datos son inválidos', async function () {
      const res = await crear({ code: 11, color: '', modelo: 'urbana', lat: 999, lng: 0 });
      expect(res.status).toBe(400);
      expect((await res.json()).detalles.length).toBeGreaterThan(0);
    });

    it('devuelve 409 si el code ya existe', async function () {
      await crear(datos);
      expect((await crear(datos)).status).toBe(409);
    });
  });

  describe('PUT /update', function () {
    it('devuelve 200 y actualiza', async function () {
      await Bicicleta.add(Bicicleta.createInstance(10, 'rojo', 'urbana', [14.07, -87.19]));
      const res = await fetch(base + '/update', { method: 'PUT', headers: h, body: JSON.stringify({ code: 10, color: 'azul', modelo: 'montaña', lat: 14.08, lng: -87.18 }) });
      expect(res.status).toBe(200);
      expect((await Bicicleta.findByCode(10)).color).toBe('azul');
    });

    it('devuelve 404 si no existe', async function () {
      const res = await fetch(base + '/update', { method: 'PUT', headers: h, body: JSON.stringify({ code: 99, color: 'azul', modelo: 'montaña', lat: 14.08, lng: -87.18 }) });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /delete', function () {
    it('devuelve 204 y elimina', async function () {
      await Bicicleta.add(Bicicleta.createInstance(10, 'rojo', 'urbana', [14.07, -87.19]));
      const res = await fetch(base + '/delete', { method: 'DELETE', headers: h, body: JSON.stringify({ code: 10 }) });
      expect(res.status).toBe(204);
      expect((await Bicicleta.allBicis()).length).toBe(0);
    });

    it('devuelve 404 si no existe', async function () {
      const res = await fetch(base + '/delete', { method: 'DELETE', headers: h, body: JSON.stringify({ code: 99 }) });
      expect(res.status).toBe(404);
    });
  });
});
