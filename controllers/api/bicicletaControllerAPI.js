const Bicicleta = require('../../models/bicicleta');

// Traduce errores de Mongoose a respuestas HTTP coherentes.
function responderError(res, err) {
  if (err.name === 'ValidationError') {
    const detalles = Object.values(err.errors).map(function (e) { return e.message; });
    return res.status(400).json({ status: 'error', message: 'Datos inválidos', detalles });
  }
  if (err.code === 11000) {
    return res.status(409).json({ status: 'error', message: 'Ya existe una bicicleta con ese code.' });
  }
  res.status(500).json({ status: 'error', message: 'Error interno.' });
}

exports.bicicleta_list = async function (req, res) {
  try {
    res.status(200).json({ bicicletas: await Bicicleta.allBicis() });
  } catch (err) { responderError(res, err); }
};

exports.bicicleta_create = async function (req, res) {
  try {
    const bici = Bicicleta.desdeBody(req.body || {});
    await Bicicleta.add(bici);
    res.status(201).json({ bicicleta: bici });
  } catch (err) { responderError(res, err); }
};

exports.bicicleta_update = async function (req, res) {
  try {
    const body = req.body || {};
    const bici = await Bicicleta.findOneAndUpdate(
      { code: Number(body.code) },
      { color: body.color, modelo: body.modelo, ubicacion: [Number(body.lat), Number(body.lng)] },
      { returnDocument: 'after', runValidators: true }
    );
    if (!bici) return res.status(404).json({ status: 'error', message: 'No existe una bicicleta con el code ' + body.code });
    res.status(200).json({ bicicleta: bici });
  } catch (err) { responderError(res, err); }
};

exports.bicicleta_delete = async function (req, res) {
  try {
    const code = Number((req.body || {}).code);
    const resultado = await Bicicleta.removeByCode(code);
    if (resultado.deletedCount === 0) {
      return res.status(404).json({ status: 'error', message: 'No existe una bicicleta con el code ' + code });
    }
    res.status(204).send();
  } catch (err) { responderError(res, err); }
};
