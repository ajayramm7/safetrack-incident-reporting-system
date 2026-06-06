const mongoose = require('mongoose');

const evidenceSchema = new mongoose.Schema(
  {
    fileName: String,
    originalName: String,
    url: String,
    mimeType: String,
    size: Number,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const timelineSchema = new mongoose.Schema(
  {
    event: String,
    status: String,
    note: String,
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true
    },
    visibility: {
      type: String,
      enum: ['public', 'internal'],
      default: 'public'
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  { timestamps: true }
);

const correctiveActionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    owner: {
      type: String,
      trim: true,
      default: ''
    },
    dueDate: Date,
    status: {
      type: String,
      enum: ['open', 'in_progress', 'done', 'overdue'],
      default: 'open'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    completedAt: Date
  },
  { timestamps: true }
);

const incidentSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      unique: true,
      index: true
    },
    reportType: {
      type: String,
      enum: ['incident', 'near_miss', 'hazard'],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000
    },
    dateOfIncident: {
      type: Date,
      required: true
    },
    location: {
      type: String,
      required: true,
      trim: true
    },
    department: {
      type: String,
      required: true,
      trim: true
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low'
    },
    potentialImpact: {
      type: String,
      trim: true,
      default: ''
    },
    immediateAction: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['submitted', 'under_review', 'assigned', 'resolved', 'closed'],
      default: 'submitted',
      index: true
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    evidence: [evidenceSchema],
    correctiveActions: [correctiveActionSchema],
    comments: [commentSchema],
    timeline: [timelineSchema],
    closedAt: Date
  },
  { timestamps: true }
);

incidentSchema.index({
  title: 'text',
  description: 'text',
  location: 'text',
  department: 'text'
});

incidentSchema.virtual('ageDays').get(function ageDays() {
  const end = this.closedAt || new Date();
  const diff = end.getTime() - this.createdAt.getTime();
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
});

incidentSchema.set('toJSON', { virtuals: true });
incidentSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Incident', incidentSchema);
