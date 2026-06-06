const express = require('express');
const { body } = require('express-validator');
const validate = require('../utils/validation');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  createIncidentRules,
  statusRules,
  actionRules,
  commentRules,
  listIncidents,
  createIncident,
  getIncident,
  updateStatus,
  assignIncident,
  addCorrectiveAction,
  updateCorrectiveAction,
  addComment
} = require('../controllers/incidentController');

const router = express.Router();

router.use(protect);

router.get('/', listIncidents);
router.post('/', upload.array('evidence', 5), createIncidentRules, validate, createIncident);
router.get('/:id', getIncident);
router.patch('/:id/status', authorize('supervisor', 'admin'), statusRules, validate, updateStatus);
router.patch(
  '/:id/assign',
  authorize('supervisor', 'admin'),
  body('assignedTo').isMongoId().withMessage('A valid assignee is required.'),
  validate,
  assignIncident
);
router.post('/:id/actions', authorize('supervisor', 'admin'), actionRules, validate, addCorrectiveAction);
router.patch(
  '/:id/actions/:actionId',
  authorize('supervisor', 'admin'),
  body('status').optional().isIn(['open', 'in_progress', 'done', 'overdue']).withMessage('Invalid action status.'),
  validate,
  updateCorrectiveAction
);
router.post('/:id/comments', commentRules, validate, addComment);

module.exports = router;
