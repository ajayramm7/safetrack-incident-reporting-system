require('dotenv').config();

const connectDB = require('./config/db');
const User = require('./models/User');
const Incident = require('./models/Incident');

const demoUsers = [
  {
    name: 'Ajay Admin',
    email: 'admin@safetrack.local',
    password: 'Password@123',
    role: 'admin',
    department: 'Safety Governance',
    status: 'active'
  },
  {
    name: 'Sonia Supervisor',
    email: 'supervisor@safetrack.local',
    password: 'Password@123',
    role: 'supervisor',
    department: 'Operations',
    status: 'active'
  },
  {
    name: 'Ravi Reporter',
    email: 'reporter@safetrack.local',
    password: 'Password@123',
    role: 'reporter',
    department: 'Maintenance',
    status: 'active'
  }
];

const demoIncidents = [
  {
    caseNumber: 'ST-2026-0001',
    reportType: 'near_miss',
    title: 'Loose cable near server room entry',
    description: 'A loose network cable was found across the server room entrance and nearly caused a trip incident during shift handover.',
    dateOfIncident: new Date('2026-06-01T10:30:00+05:30'),
    location: 'Block A, Server Room',
    department: 'IT Infrastructure',
    severity: 'medium',
    potentialImpact: 'Potential slip or trip injury and equipment damage.',
    immediateAction: 'Cable was temporarily taped and the area was marked.',
    status: 'under_review',
    createdAt: new Date('2026-06-01T11:00:00+05:30'),
    updatedAt: new Date('2026-06-01T11:00:00+05:30')
  },
  {
    caseNumber: 'ST-2026-0002',
    reportType: 'incident',
    title: 'Minor hand injury during equipment handling',
    description: 'A technician received a small cut while moving a metal panel without cut-resistant gloves.',
    dateOfIncident: new Date('2026-06-02T15:00:00+05:30'),
    location: 'Workshop Bay 2',
    department: 'Maintenance',
    severity: 'high',
    potentialImpact: 'Could become a serious laceration if controls are not improved.',
    immediateAction: 'First aid was provided and gloves were issued.',
    status: 'assigned',
    createdAt: new Date('2026-06-02T16:00:00+05:30'),
    updatedAt: new Date('2026-06-02T16:00:00+05:30')
  },
  {
    caseNumber: 'ST-2026-0003',
    reportType: 'hazard',
    title: 'Blocked emergency exit path',
    description: 'Storage boxes were placed in front of the emergency exit route on the ground floor.',
    dateOfIncident: new Date('2026-06-03T11:15:00+05:30'),
    location: 'Ground Floor East Exit',
    department: 'Facilities',
    severity: 'critical',
    potentialImpact: 'Emergency evacuation delay.',
    immediateAction: 'Boxes were moved and floor markings were refreshed.',
    status: 'resolved',
    createdAt: new Date('2026-06-03T11:45:00+05:30'),
    updatedAt: new Date('2026-06-04T12:00:00+05:30'),
    closedAt: new Date('2026-06-04T12:00:00+05:30')
  }
];

async function upsertUser(data) {
  const existing = await User.findOne({ email: data.email });

  if (existing) {
    return existing;
  }

  return User.create(data);
}

async function seed() {
  await connectDB();

  const [admin, supervisor, reporter] = await Promise.all(demoUsers.map(upsertUser));
  const existingIncidents = await Incident.countDocuments();

  if (existingIncidents === 0) {
    await Incident.insertMany(
      demoIncidents.map((incident) => ({
        ...incident,
        reportedBy: reporter._id,
        assignedTo: incident.status === 'assigned' ? supervisor._id : undefined,
        timeline: [
          {
            event: 'Demo report created',
            status: incident.status,
            note: 'Seed data for project demonstration.',
            actor: admin._id
          }
        ],
        correctiveActions:
          incident.status === 'resolved'
            ? [
                {
                  title: 'Add weekly emergency exit inspection',
                  owner: 'Facilities team',
                  status: 'done',
                  notes: 'Checklist added to morning safety walk.',
                  createdBy: supervisor._id,
                  completedAt: incident.closedAt
                }
              ]
            : []
      }))
    );
  } else {
    await Promise.all(
      demoIncidents.map((incident) =>
        Incident.updateOne(
          { caseNumber: incident.caseNumber },
          {
            $set: {
              createdAt: incident.createdAt,
              updatedAt: incident.updatedAt,
              closedAt: incident.closedAt
            }
          }
        )
      )
    );
  }

  console.log('Seed complete.');
  console.log('Admin: admin@safetrack.local / Password@123');
  console.log('Supervisor: supervisor@safetrack.local / Password@123');
  console.log('Reporter: reporter@safetrack.local / Password@123');
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
