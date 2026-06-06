const { body } = require('express-validator');
const Incident = require('../models/Incident');
const User = require('../models/User');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
const { sendMail } = require('../config/mail');

const createIncidentRules = [
  body('reportType').isIn(['incident', 'near_miss', 'hazard']).withMessage('Invalid report type.'),
  body('title').trim().isLength({ min: 4, max: 120 }).withMessage('Title must be 4 to 120 characters.'),
  body('description').trim().isLength({ min: 10, max: 3000 }).withMessage('Description must be 10 to 3000 characters.'),
  body('dateOfIncident').isISO8601().withMessage('Incident date is required.'),
  body('location').trim().notEmpty().withMessage('Location is required.'),
  body('department').trim().notEmpty().withMessage('Department is required.'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity.')
];

const statusRules = [
  body('status').optional().isIn(['submitted', 'under_review', 'assigned', 'resolved', 'closed']).withMessage('Invalid status.'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity.'),
  body('note').optional().trim().isLength({ max: 1200 }).withMessage('Note is too long.')
];

const actionRules = [
  body('title').trim().isLength({ min: 4, max: 160 }).withMessage('Action title must be 4 to 160 characters.'),
  body('owner').optional().trim().isLength({ max: 80 }).withMessage('Owner is too long.'),
  body('dueDate').optional({ checkFalsy: true }).isISO8601().withMessage('Due date must be valid.'),
  body('notes').optional().trim().isLength({ max: 1200 }).withMessage('Notes are too long.')
];

const commentRules = [
  body('message').trim().isLength({ min: 2, max: 1200 }).withMessage('Comment must be 2 to 1200 characters.'),
  body('visibility').optional().isIn(['public', 'internal']).withMessage('Invalid visibility.')
];

function roleScope(user) {
  if (user.role === 'reporter') {
    return { reportedBy: user._id };
  }

  return {};
}

function canAccess(incident, user) {
  if (user.role !== 'reporter') {
    return true;
  }

  const reporterId = incident.reportedBy?._id || incident.reportedBy;
  return String(reporterId) === String(user._id);
}

function mapEvidence(files = []) {
  return files.map((file) => ({
    fileName: file.filename,
    originalName: file.originalname,
    url: `/uploads/${file.filename}`,
    mimeType: file.mimetype,
    size: file.size
  }));
}

async function generateCaseNumber() {
  const year = new Date().getFullYear();
  const yearStart = new Date(`${year}-01-01T00:00:00.000Z`);
  const count = await Incident.countDocuments({ createdAt: { $gte: yearStart } });
  return `ST-${year}-${String(count + 1).padStart(4, '0')}`;
}

async function notifyRoleRecipients({ roles, incident, title, message, type, metadata = {} }) {
  const users = await User.find({ role: { $in: roles }, status: 'active' }).select('email name role');

  if (!users.length) {
    return;
  }

  await Notification.insertMany(
    users.map((user) => ({
      recipient: user._id,
      incident: incident._id,
      title,
      message,
      type,
      metadata
    }))
  );

  await Promise.allSettled(
    users.map((user) =>
      sendMail({
        to: user.email,
        subject: title,
        text: message,
        html: `<p>${message}</p><p>Case: <strong>${incident.caseNumber}</strong></p>`
      })
    )
  );
}

async function notifyUser({ userId, incident, title, message, type, metadata = {} }) {
  if (!userId) {
    return;
  }

  await Notification.create({
    recipient: userId,
    incident: incident._id,
    title,
    message,
    type,
    metadata
  });
}

function sanitizeIncidentForUser(incident, user) {
  const output = incident.toObject({ virtuals: true });

  if (user.role === 'reporter') {
    output.comments = output.comments.filter((comment) => comment.visibility === 'public');
  }

  return output;
}

const listIncidents = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
  const query = { ...roleScope(req.user) };

  ['status', 'severity', 'reportType', 'department'].forEach((field) => {
    if (req.query[field]) {
      query[field] = req.query[field];
    }
  });

  if (req.query.dateFrom || req.query.dateTo) {
    query.dateOfIncident = {};
    if (req.query.dateFrom) query.dateOfIncident.$gte = new Date(req.query.dateFrom);
    if (req.query.dateTo) query.dateOfIncident.$lte = new Date(req.query.dateTo);
  }

  if (req.query.search) {
    const search = new RegExp(req.query.search, 'i');
    query.$or = [{ title: search }, { description: search }, { location: search }, { caseNumber: search }];
  }

  const [incidents, total] = await Promise.all([
    Incident.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('reportedBy', 'name email department')
      .populate('assignedTo', 'name email'),
    Incident.countDocuments(query)
  ]);

  res.json({
    incidents,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

const createIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.create({
    caseNumber: await generateCaseNumber(),
    reportType: req.body.reportType,
    title: req.body.title,
    description: req.body.description,
    dateOfIncident: req.body.dateOfIncident,
    location: req.body.location,
    department: req.body.department,
    severity: req.body.severity || 'low',
    potentialImpact: req.body.potentialImpact || '',
    immediateAction: req.body.immediateAction || '',
    reportedBy: req.user._id,
    evidence: mapEvidence(req.files),
    timeline: [
      {
        event: 'Report submitted',
        status: 'submitted',
        note: 'Initial report created by the reporter.',
        actor: req.user._id
      }
    ]
  });

  await AuditLog.create({
    actor: req.user._id,
    action: 'incident.create',
    entityType: 'Incident',
    entityId: String(incident._id),
    details: { caseNumber: incident.caseNumber, severity: incident.severity },
    ip: req.ip
  });

  await notifyRoleRecipients({
    roles: ['supervisor', 'admin'],
    incident,
    title: `New ${incident.reportType.replace('_', ' ')} reported`,
    message: `${req.user.name} submitted ${incident.caseNumber}: ${incident.title}.`,
    type: 'new_report',
    metadata: { caseNumber: incident.caseNumber, severity: incident.severity }
  });

  const populated = await Incident.findById(incident._id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email');

  res.status(201).json({ message: 'Incident report submitted.', incident: populated });
});

const getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email')
    .populate('comments.author', 'name role');

  if (!incident || !canAccess(incident, req.user)) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  res.json({ incident: sanitizeIncidentForUser(incident, req.user) });
});

const updateStatus = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate('reportedBy', 'name email');

  if (!incident) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  const previous = {
    status: incident.status,
    severity: incident.severity
  };

  if (req.body.status) {
    incident.status = req.body.status;
    incident.closedAt = ['resolved', 'closed'].includes(req.body.status) ? new Date() : undefined;
  }

  if (req.body.severity) {
    incident.severity = req.body.severity;
  }

  if (req.body.note) {
    incident.comments.push({
      message: req.body.note,
      visibility: 'public',
      author: req.user._id
    });
  }

  incident.timeline.push({
    event: 'Status reviewed',
    status: incident.status,
    note: req.body.note || `Updated from ${previous.status} to ${incident.status}.`,
    actor: req.user._id
  });

  await incident.save();

  await notifyUser({
    userId: incident.reportedBy._id,
    incident,
    title: `Report ${incident.status.replace('_', ' ')}`,
    message: `${incident.caseNumber} was updated by ${req.user.name}.`,
    type: 'status_update',
    metadata: { previous, current: { status: incident.status, severity: incident.severity } }
  });

  await AuditLog.create({
    actor: req.user._id,
    action: 'incident.status.update',
    entityType: 'Incident',
    entityId: String(incident._id),
    details: { previous, current: { status: incident.status, severity: incident.severity } },
    ip: req.ip
  });

  const populated = await Incident.findById(incident._id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email')
    .populate('comments.author', 'name role');

  res.json({ message: 'Incident updated.', incident: populated });
});

const assignIncident = asyncHandler(async (req, res) => {
  const assignee = await User.findOne({
    _id: req.body.assignedTo,
    role: { $in: ['supervisor', 'admin'] },
    status: 'active'
  });

  if (!assignee) {
    return res.status(404).json({ message: 'Active supervisor or admin assignee not found.' });
  }

  const incident = await Incident.findById(req.params.id).populate('reportedBy', 'name email');

  if (!incident) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  incident.assignedTo = assignee._id;

  if (!['resolved', 'closed'].includes(incident.status)) {
    incident.status = 'assigned';
  }

  incident.timeline.push({
    event: 'Incident assigned',
    status: incident.status,
    note: `Assigned to ${assignee.name}.`,
    actor: req.user._id
  });

  await incident.save();

  await notifyUser({
    userId: assignee._id,
    incident,
    title: 'Incident assigned',
    message: `${req.user.name} assigned ${incident.caseNumber} to you.`,
    type: 'assignment'
  });

  await notifyUser({
    userId: incident.reportedBy._id,
    incident,
    title: 'Report assigned for review',
    message: `${incident.caseNumber} has been assigned to ${assignee.name}.`,
    type: 'assignment'
  });

  await AuditLog.create({
    actor: req.user._id,
    action: 'incident.assign',
    entityType: 'Incident',
    entityId: String(incident._id),
    details: { assignedTo: assignee._id },
    ip: req.ip
  });

  const populated = await Incident.findById(incident._id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email');

  res.json({ message: 'Incident assigned.', incident: populated });
});

const addCorrectiveAction = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate('reportedBy', 'name email');

  if (!incident) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  incident.correctiveActions.push({
    title: req.body.title,
    owner: req.body.owner || '',
    dueDate: req.body.dueDate || undefined,
    notes: req.body.notes || '',
    createdBy: req.user._id
  });

  incident.timeline.push({
    event: 'Corrective action added',
    status: incident.status,
    note: req.body.title,
    actor: req.user._id
  });

  await incident.save();

  await notifyUser({
    userId: incident.reportedBy._id,
    incident,
    title: 'Corrective action added',
    message: `A corrective action was added to ${incident.caseNumber}.`,
    type: 'action'
  });

  await AuditLog.create({
    actor: req.user._id,
    action: 'incident.action.create',
    entityType: 'Incident',
    entityId: String(incident._id),
    details: { title: req.body.title },
    ip: req.ip
  });

  const populated = await Incident.findById(incident._id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email');

  res.status(201).json({ message: 'Corrective action added.', incident: populated });
});

const updateCorrectiveAction = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate('reportedBy', 'name email');

  if (!incident) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  const action = incident.correctiveActions.id(req.params.actionId);

  if (!action) {
    return res.status(404).json({ message: 'Corrective action not found.' });
  }

  ['title', 'owner', 'notes', 'status'].forEach((field) => {
    if (req.body[field] !== undefined) {
      action[field] = req.body[field];
    }
  });

  if (req.body.dueDate !== undefined) {
    action.dueDate = req.body.dueDate || undefined;
  }

  action.completedAt = action.status === 'done' ? new Date() : undefined;

  incident.timeline.push({
    event: 'Corrective action updated',
    status: incident.status,
    note: `${action.title} marked ${action.status}.`,
    actor: req.user._id
  });

  await incident.save();

  await notifyUser({
    userId: incident.reportedBy._id,
    incident,
    title: 'Corrective action updated',
    message: `An action on ${incident.caseNumber} is now ${action.status}.`,
    type: 'action'
  });

  res.json({ message: 'Corrective action updated.', incident });
});

const addComment = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);

  if (!incident || !canAccess(incident, req.user)) {
    return res.status(404).json({ message: 'Incident not found.' });
  }

  const visibility = req.user.role === 'reporter' ? 'public' : req.body.visibility || 'public';

  incident.comments.push({
    message: req.body.message,
    visibility,
    author: req.user._id
  });

  incident.timeline.push({
    event: 'Comment added',
    status: incident.status,
    note: visibility === 'internal' ? 'Internal note added.' : req.body.message,
    actor: req.user._id
  });

  await incident.save();

  if (req.user.role === 'reporter') {
    await notifyRoleRecipients({
      roles: ['supervisor', 'admin'],
      incident,
      title: 'Reporter comment added',
      message: `${req.user.name} added a comment to ${incident.caseNumber}.`,
      type: 'comment'
    });
  } else {
    await notifyUser({
      userId: incident.reportedBy,
      incident,
      title: 'Comment added to your report',
      message: `${req.user.name} added a comment to ${incident.caseNumber}.`,
      type: 'comment'
    });
  }

  const populated = await Incident.findById(incident._id)
    .populate('reportedBy', 'name email department')
    .populate('assignedTo', 'name email')
    .populate('comments.author', 'name role');

  res.status(201).json({ message: 'Comment added.', incident: sanitizeIncidentForUser(populated, req.user) });
});

module.exports = {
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
};
