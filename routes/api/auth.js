const express = require('express');
const router = express.Router();
const limites = require('../../middleware/limites');
const authController = require('../../controllers/api/authControllerAPI');

router.post('/authenticate', limites.login, authController.authenticate);
router.post('/facebook_token', limites.login, authController.facebookToken);

module.exports = router;
