const mongoose = require('mongoose');
const crypto = require('crypto');
const Schema = mongoose.Schema;

// Token de verificación de cuenta. Mongo lo borra solo a las 12 horas (índice TTL en createdAt).
const tokenSchema = new Schema({
  _userId: { type: Schema.Types.ObjectId, required: true, ref: 'Usuario' },
  token: { type: String, required: true, unique: true },
  createdAt: { type: Date, required: true, default: Date.now, expires: 43200 }
});

tokenSchema.statics.crearPara = function (usuario) {
  return this.create({ _userId: usuario._id, token: crypto.randomBytes(32).toString('hex') });
};

module.exports = mongoose.model('Token', tokenSchema);
