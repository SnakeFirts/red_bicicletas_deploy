const Bicicleta = require('../../models/bicicleta');

describe('Modelo Bicicleta', function () {
  describe('createInstance / add / allBicis', function () {
    it('crea una instancia con los datos recibidos', function () {
      const bici = Bicicleta.createInstance(1, 'verde', 'urbana', [14.07, -87.19]);
      expect(bici.code).toBe(1);
      expect(bici.color).toBe('verde');
      expect(bici.ubicacion[0]).toBe(14.07);
      expect(bici.ubicacion[1]).toBe(-87.19);
    });

    it('comienza vacía y agrega solo una bici', async function () {
      expect((await Bicicleta.allBicis()).length).toBe(0);
      await Bicicleta.add(Bicicleta.createInstance(1, 'verde', 'urbana', [14.07, -87.19]));
      const bicis = await Bicicleta.allBicis();
      expect(bicis.length).toBe(1);
      expect(bicis[0].code).toBe(1);
    });
  });

  describe('findByCode / removeByCode', function () {
    beforeEach(async function () {
      await Bicicleta.add(Bicicleta.createInstance(1, 'verde', 'urbana', [14.07, -87.19]));
      await Bicicleta.add(Bicicleta.createInstance(2, 'roja', 'montaña', [14.08, -87.18]));
    });

    it('devuelve la bici con ese code o null', async function () {
      expect((await Bicicleta.findByCode(1)).color).toBe('verde');
      expect(await Bicicleta.findByCode(99)).toBeNull();
    });

    it('elimina solo la bici indicada', async function () {
      await Bicicleta.removeByCode(1);
      const bicis = await Bicicleta.allBicis();
      expect(bicis.length).toBe(1);
      expect(bicis[0].code).toBe(2);
    });

    it('siguienteCode devuelve el mayor + 1', async function () {
      expect(await Bicicleta.siguienteCode()).toBe(3);
    });
  });

  describe('validaciones', function () {
    it('exige color, modelo y code', async function () {
      const error = await Bicicleta.createInstance(undefined, '', '', [14.07, -87.19]).validate().catch(function (e) { return e; });
      expect(Object.keys(error.errors).sort()).toEqual(['code', 'color', 'modelo']);
    });

    it('rechaza ubicaciones fuera de rango o incompletas', async function () {
      const fueraDeRango = await Bicicleta.createInstance(1, 'rojo', 'urbana', [123, -87]).validate().catch(function (e) { return e; });
      const incompleta = await Bicicleta.createInstance(1, 'rojo', 'urbana', [14.07]).validate().catch(function (e) { return e; });
      expect(fueraDeRango.errors.ubicacion).toBeDefined();
      expect(incompleta.errors.ubicacion).toBeDefined();
    });

    it('no permite dos bicicletas con el mismo code', async function () {
      await Bicicleta.add(Bicicleta.createInstance(5, 'rojo', 'urbana', [14.07, -87.19]));
      const error = await Bicicleta.add(Bicicleta.createInstance(5, 'azul', 'ruta', [14.08, -87.18])).catch(function (e) { return e; });
      expect(error.code).toBe(11000);
    });
  });
});
