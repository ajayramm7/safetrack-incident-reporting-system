const asyncHandler = require('../utils/asyncHandler');
const Incident = require('../models/Incident');
const Notification = require('../models/Notification');

function buildScope(user) {
  if (user.role === 'reporter') {
    return { reportedBy: user._id };
  }

  return {};
}

async function groupByField(match, field) {
  return Incident.aggregate([
    { $match: match },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
}

const overview = asyncHandler(async (req, res) => {
  const match = buildScope(req.user);
  const openStatuses = ['submitted', 'under_review', 'assigned'];
  const since = new Date();
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);

  const [
    total,
    open,
    critical,
    nearMiss,
    statusBreakdown,
    severityBreakdown,
    typeBreakdown,
    departmentBreakdown,
    trend,
    recentIncidents,
    unreadNotifications
  ] = await Promise.all([
    Incident.countDocuments(match),
    Incident.countDocuments({ ...match, status: { $in: openStatuses } }),
    Incident.countDocuments({ ...match, severity: 'critical' }),
    Incident.countDocuments({ ...match, reportType: 'near_miss' }),
    groupByField(match, 'status'),
    groupByField(match, 'severity'),
    groupByField(match, 'reportType'),
    groupByField(match, 'department'),
    Incident.aggregate([
      { $match: { ...match, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Incident.find(match)
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('reportedBy', 'name email department')
      .populate('assignedTo', 'name email'),
    Notification.countDocuments({ recipient: req.user._id, read: false })
  ]);

  const closedMetrics = await Incident.aggregate([
    {
      $match: {
        ...match,
        status: { $in: ['resolved', 'closed'] },
        closedAt: { $ne: null }
      }
    },
    {
      $project: {
        resolutionHours: {
          $divide: [{ $subtract: ['$closedAt', '$createdAt'] }, 1000 * 60 * 60]
        }
      }
    },
    {
      $group: {
        _id: null,
        averageResolutionHours: { $avg: '$resolutionHours' }
      }
    }
  ]);

  res.json({
    metrics: {
      total,
      open,
      critical,
      nearMiss,
      unreadNotifications,
      averageResolutionHours: Math.max(0, Math.round(closedMetrics[0]?.averageResolutionHours || 0))
    },
    breakdowns: {
      status: statusBreakdown,
      severity: severityBreakdown,
      reportType: typeBreakdown,
      department: departmentBreakdown.slice(0, 8)
    },
    trend,
    recentIncidents
  });
});

module.exports = { overview };
