const express = require('express');
const validate = require('../utils/validation');
const { protect } = require('../middleware/auth');
const {
  registerRules,
  loginRules,
  register,
  login,
  me
} = require('../controllers/authController');

const router = express.Router();

router.post('/register', registerRules, validate, register);
router.post('/login', loginRules, validate, login);
router.get('/me', protect, me);

module.exports = router;
