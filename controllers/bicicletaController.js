// Vista web del mapa (protegida por sesión). La API JWT vive en controllers/api/.
const Bicicleta = require('../models/bicicleta');

exports.mapa = function (req, res) {
  res.render('index', { title: 'Mapa', bodyClass: 'pagina-mapa' });
};

exports.datos = async function (req, res, next) {
  try {
    res.json({ bicicletas: await Bicicleta.allBicis() });
  } catch (err) { next(err); }
};

exports.crear = async function (req, res) {
  try {
    const body = Object.assign({}, req.body, { code: await Bicicleta.siguienteCode() });
    const bici = Bicicleta.desdeBody(body);
    await Bicicleta.add(bici);
    res.status(201).json({ bicicleta: bici });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ status: 'error', message: Object.values(err.errors).map(function (e) { return e.message; }).join(' ') });
    }
    res.status(500).json({ status: 'error', message: 'No se pudo guardar la bicicleta.' });
  }
};
