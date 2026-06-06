const express = require('express');
const { protect } = require('../middleware/auth');
const { overview } = require('../controllers/dashboardController');

const router = express.Router();

router.get('/overview', protect, overview);

module.exports = router;
