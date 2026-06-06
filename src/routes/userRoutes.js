const express = require('express');
const validate = require('../utils/validation');
const { protect, authorize } = require('../middleware/auth');
const {
  updateStatusRules,
  listUsers,
  listAssignees,
  updateUserStatus
} = require('../controllers/userController');

const router = express.Router();

router.use(protect);

router.get('/assignees', authorize('supervisor', 'admin'), listAssignees);
router.get('/', authorize('admin'), listUsers);
router.patch('/:id/status', authorize('admin'), updateStatusRules, validate, updateUserStatus);

module.exports = router;
