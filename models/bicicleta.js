const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// ubicacion = [latitud, longitud]
function ubicacionValida(u) {
  return Array.isArray(u) && u.length === 2 &&
    Number.isFinite(u[0]) && Number.isFinite(u[1]) &&
    u[0] >= -90 && u[0] <= 90 && u[1] >= -180 && u[1] <= 180;
}

const bicicletaSchema = new Schema({
  code: {
    type: Number, required: [true, 'El code es obligatorio'], unique: true,
    min: [1, 'El code debe ser mayor que 0'],
    validate: { validator: Number.isInteger, message: 'El code debe ser un número entero' }
  },
  color: { type: String, trim: true, required: [true, 'El color es obligatorio'], maxlength: 30 },
  modelo: { type: String, trim: true, required: [true, 'El modelo es obligatorio'], maxlength: 40 },
  ubicacion: {
    type: [Number], required: [true, 'La ubicación es obligatoria'],
    validate: { validator: ubicacionValida, message: 'La ubicación debe ser [latitud, longitud] válida' }
  }
}, { timestamps: true });

bicicletaSchema.statics.createInstance = function (code, color, modelo, ubicacion) {
  return new this({ code, color, modelo, ubicacion });
};

// Crea una instancia a partir de un body {code, color, modelo, lat, lng}.
bicicletaSchema.statics.desdeBody = function (body) {
  return this.createInstance(Number(body.code), body.color, body.modelo, [Number(body.lat), Number(body.lng)]);
};

bicicletaSchema.statics.siguienteCode = async function () {
  const ultima = await this.findOne().sort({ code: -1 }).select('code');
  return ultima ? ultima.code + 1 : 1;
};

bicicletaSchema.methods.toString = function () {
  return 'code: ' + this.code + ' | color: ' + this.color;
};

bicicletaSchema.statics.allBicis = function () { return this.find({}).sort({ code: 1 }); };
bicicletaSchema.statics.add = function (aBici) { return this.create(aBici); };
bicicletaSchema.statics.findByCode = function (aCode) { return this.findOne({ code: aCode }); };
bicicletaSchema.statics.removeByCode = function (aCode) { return this.deleteOne({ code: aCode }); };

module.exports = mongoose.model('Bicicleta', bicicletaSchema);
