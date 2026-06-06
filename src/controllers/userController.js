const { body } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');

const updateStatusRules = [
  body('status').isIn(['pending', 'active', 'rejected', 'inactive']).withMessage('Invalid status.')
];

const listUsers = asyncHandler(async (req, res) => {
  const query = {};

  if (req.query.role) {
    query.role = req.query.role;
  }

  if (req.query.status) {
    query.status = req.query.status;
  }

  if (req.query.search) {
    const search = new RegExp(req.query.search, 'i');
    query.$or = [{ name: search }, { email: search }, { department: search }];
  }

  const users = await User.find(query).sort({ createdAt: -1 });
  res.json({ users });
});

const listAssignees = asyncHandler(async (req, res) => {
  const users = await User.find({
    role: { $in: ['supervisor', 'admin'] },
    status: 'active'
  }).sort({ name: 1 });

  res.json({ users });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

  if (String(user._id) === String(req.user._id) && status !== 'active') {
    return res.status(400).json({ message: 'You cannot deactivate or reject your own account.' });
  }

  const previousStatus = user.status;
  user.status = status;
  await user.save();

  await Notification.create({
    recipient: user._id,
    title: `Account ${status}`,
    message: `Your SafeTrack account status changed from ${previousStatus} to ${status}.`,
    type: 'status_update',
    metadata: { previousStatus, status }
  });

  await AuditLog.create({
    actor: req.user._id,
    action: 'user.status.update',
    entityType: 'User',
    entityId: String(user._id),
    details: { previousStatus, status },
    ip: req.ip
  });

  res.json({ message: 'User status updated.', user });
});

module.exports = {
  updateStatusRules,
  listUsers,
  listAssignees,
  updateUserStatus
};
