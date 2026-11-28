const express = require('express');
const router = express.Router();
const { loggedIn } = require('../middleware/auth');
const bicicletas = require('../controllers/bicicletaController');

router.get('/', loggedIn, bicicletas.mapa);
router.get('/bicicletas/datos', loggedIn, bicicletas.datos);
router.post('/bicicletas', loggedIn, bicicletas.crear);

module.exports = router;
