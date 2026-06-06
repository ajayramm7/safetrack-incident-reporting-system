const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const registerRules = [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  body('role').optional().isIn(['reporter', 'supervisor', 'admin']).withMessage('Invalid role.'),
  body('department').optional().trim().isLength({ max: 80 }).withMessage('Department is too long.'),
  body('phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number is too long.')
];

const loginRules = [
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.')
];

function signToken(user) {
  const secret = process.env.JWT_SECRET || 'dev-only-change-this-secret';
  return jwt.sign({ id: user._id, role: user.role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'reporter', department = 'General', phone = '', adminCode = '' } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  if (role === 'admin') {
    const expectedCode = process.env.ADMIN_SETUP_CODE || 'SAFEADMIN2026';
    if (adminCode !== expectedCode) {
      return res.status(403).json({ message: 'Invalid admin setup code.' });
    }
  }

  const status = role === 'supervisor' ? 'pending' : 'active';
  const user = await User.create({ name, email, password, role, department, phone, status });

  await AuditLog.create({
    actor: user._id,
    action: 'auth.register',
    entityType: 'User',
    entityId: String(user._id),
    details: { role, status },
    ip: req.ip
  });

  if (status !== 'active') {
    return res.status(201).json({
      message: 'Registration submitted. An administrator must approve this account before login.',
      user
    });
  }

  res.status(201).json({
    message: 'Registration successful.',
    token: signToken(user),
    user
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  if (user.status !== 'active') {
    return res.status(403).json({ message: `Your account is ${user.status}. Contact an administrator.` });
  }

  user.lastLoginAt = new Date();
  await user.save();

  await AuditLog.create({
    actor: user._id,
    action: 'auth.login',
    entityType: 'User',
    entityId: String(user._id),
    ip: req.ip
  });

  res.json({
    message: 'Login successful.',
    token: signToken(user),
    user
  });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

module.exports = {
  registerRules,
  loginRules,
  register,
  login,
  me
};
