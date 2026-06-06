const express = require('express');
const { protect } = require('../middleware/auth');
const {
  listNotifications,
  markNotificationRead,
  markAllRead
} = require('../controllers/notificationController');

const router = express.Router();

router.use(protect);

router.get('/', listNotifications);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markNotificationRead);

module.exports = router;
