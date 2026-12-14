import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_PRIORITIES,
  Complaint,
  type ComplaintCategory,
  type ComplaintData,
  Officer,
  type OfficerData,
  type PriorityLevel,
  Status,
  validateComplaintForm,
} from './src/models/ComplaintSystem.ts';

interface PortalStore {
  categories: ComplaintCategory[];
  officers: OfficerData[];
  complaints: ComplaintData[];
  nextSequence: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureStorePathSafe(): void {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createInitialSeed(): PortalStore {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  const officers: OfficerData[] = [
    {
      id: 'off-maya-lin',
      name: 'Maya Lin',
      role: 'Operations Triage Lead',
      department: 'Infrastructure & Facilities',
      email: 'maya.lin@resolvedesk.org',
      avatarUrl: '/src/assets/images/officer_maya_lin_1797248877004.jpg',
      maxActiveCases: 6,
    },
    {
      id: 'off-david-okafor',
      name: 'David Okafor',
      role: 'Senior Compliance Officer',
      department: 'Billing & Policy Compliance',
      email: 'david.okafor@resolvedesk.org',
      avatarUrl: '/src/assets/images/officer_david_okafor_1797248876931.jpg',
      maxActiveCases: 5,
    },
    {
      id: 'off-sarah-jenkins',
      name: 'Sarah Jenkins',
      role: 'Technical Systems Lead',
      department: 'IT & Network Reliability',
      email: 'sarah.jenkins@resolvedesk.org',
      avatarUrl: '/src/assets/images/officer_elena_rostova_1797248877671.jpg',
      maxActiveCases: 6,
    },
  ];

  const categories: ComplaintCategory[] = [
    {
      id: 'cat-network',
      name: 'Network & Connectivity',
      department: 'IT & Network Reliability',
      slaHours: 4,
      active: true,
    },
    {
      id: 'cat-facilities',
      name: 'Facilities & Safety',
      department: 'Infrastructure & Facilities',
      slaHours: 12,
      active: true,
    },
    {
      id: 'cat-billing',
      name: 'Billing & Invoice Disputes',
      department: 'Billing & Policy Compliance',
      slaHours: 24,
      active: true,
    },
    {
      id: 'cat-access',
      name: 'Identity & Portal Access',
      department: 'IT & Network Reliability',
      slaHours: 6,
      active: true,
    },
    {
      id: 'cat-service',
      name: 'Service Quality & SLA',
      department: 'Operations Triage',
      slaHours: 16,
      active: true,
    },
  ];

  const complaints: ComplaintData[] = [
    {
      id: 'cmp-1041',
      ticketNumber: 'TCK-1041',
      subject: 'Packet loss on East Wing gateway switches',
      description:
        'Intermittent 18% packet drop observed across VLAN 24 workstations during morning sync window, impacting ticketing terminals.',
      priority: 'Critical',
      categoryId: 'cat-network',
      categoryName: 'Network & Connectivity',
      reporterName: 'Priya Ramanathan',
      reporterEmail: 'priya.r@campus-ops.org',
      status: 'Pending',
      assignedOfficer: officers[2],
      assignmentReviewStatus: 'Pending PR Review',
      prBranch: 'feature/officer-assign-tck-1041',
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(5),
      slaDeadline: hoursAgo(2),
    },
    {
      id: 'cmp-1042',
      ticketNumber: 'TCK-1042',
      subject: 'Emergency stairwell lighting failure on Floor 3',
      description:
        'Motion-activated backup fixtures along the north stairwell landing stay unlit after dusk and require electrical inspection.',
      priority: 'High',
      categoryId: 'cat-facilities',
      categoryName: 'Facilities & Safety',
      reporterName: 'Marcus Vance',
      reporterEmail: 'm.vance@campus-ops.org',
      status: 'Pending',
      assignedOfficer: null,
      assignmentReviewStatus: 'Unassigned',
      prBranch: null,
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(3),
      slaDeadline: hoursFromNow(9),
    },
    {
      id: 'cmp-1043',
      ticketNumber: 'TCK-1043',
      subject: 'Duplicate Q4 municipal utility surcharge billed',
      description:
        'Statement #INV-8821 reflects two identical regional water assessment charges for the November cycle; credit memo requested.',
      priority: 'Medium',
      categoryId: 'cat-billing',
      categoryName: 'Billing & Invoice Disputes',
      reporterName: 'Hannah Sato',
      reporterEmail: 'hsato@vendor-group.org',
      status: 'In-Progress',
      assignedOfficer: officers[1],
      assignmentReviewStatus: 'Approved',
      prBranch: 'feature/officer-assign-tck-1043',
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(2),
      slaDeadline: hoursFromNow(10),
    },
    {
      id: 'cmp-1044',
      ticketNumber: 'TCK-1044',
      subject: 'SSO token timeout looping for field inspectors',
      description:
        'Mobile tablet sessions expire after 12 minutes despite 8-hour policy window, forcing re-authentication during field audits.',
      priority: 'High',
      categoryId: 'cat-access',
      categoryName: 'Identity & Portal Access',
      reporterName: 'Daniel Brooks',
      reporterEmail: 'dbrooks@field-audit.org',
      status: 'In-Progress',
      assignedOfficer: officers[2],
      assignmentReviewStatus: 'Pending PR Review',
      prBranch: 'feature/officer-assign-tck-1044',
      createdAt: hoursAgo(8),
      updatedAt: hoursAgo(1),
      slaDeadline: hoursAgo(1),
    },
    {
      id: 'cmp-1045',
      ticketNumber: 'TCK-1045',
      subject: 'HVAC damper calibration drift in Archive Room B',
      description:
        'Humidity rose above 62% RH overnight due to stuck supply damper actuator; maintenance team recalibrated sensor array.',
      priority: 'Low',
      categoryId: 'cat-facilities',
      categoryName: 'Facilities & Safety',
      reporterName: 'Claire Moreau',
      reporterEmail: 'c.moreau@archive-unit.org',
      status: 'Resolved',
      assignedOfficer: officers[0],
      assignmentReviewStatus: 'Approved',
      prBranch: 'feature/officer-assign-tck-1045',
      createdAt: hoursAgo(28),
      updatedAt: hoursAgo(4),
      slaDeadline: hoursFromNow(4),
    },
    {
      id: 'cmp-1046',
      ticketNumber: 'TCK-1046',
      subject: 'Delayed automated receipt dispatch for web filings',
      description:
        'Outbound SMTP relay queue delayed confirmation receipts by 45 minutes; queue worker concurrency was scaled and verified.',
      priority: 'Medium',
      categoryId: 'cat-service',
      categoryName: 'Service Quality & SLA',
      reporterName: 'Liam Gallagher',
      reporterEmail: 'liam.g@public-desk.org',
      status: 'Resolved',
      assignedOfficer: officers[0],
      assignmentReviewStatus: 'Approved',
      prBranch: 'feature/officer-assign-tck-1046',
      createdAt: hoursAgo(36),
      updatedAt: hoursAgo(9),
      slaDeadline: hoursFromNow(12),
    },
  ];

  return {
    categories,
    officers,
    complaints,
    nextSequence: 1047,
  };
}

function readStore(): PortalStore {
  ensureStorePathSafe();
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createInitialSeed();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  return JSON.parse(raw) as PortalStore;
}

function writeStore(store: PortalStore): void {
  ensureStorePathSafe();
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

function buildMarkdownSummary(store: PortalStore): string {
  const instances = store.complaints.map((c) => Complaint.fromJSON(c));
  const pending = instances.filter((c) => c.status.equals(Status.PENDING));
  const inProgress = instances.filter((c) => c.status.equals(Status.IN_PROGRESS));
  const resolved = instances.filter((c) => c.status.equals(Status.RESOLVED));
  const escalated = instances.filter((c) => c.isEscalated());
  const dateStr = new Date().toISOString().split('T')[0];

  const lines: string[] = [
    `# ResolveDesk Daily Complaint Summary (${dateStr})`,
    '',
    `- Total Complaints: ${instances.length}`,
    `- Pending: ${pending.length}`,
    `- In-Progress: ${inProgress.length}`,
    `- Resolved: ${resolved.length}`,
    `- Active SLA Escalations: ${escalated.length}`,
    '',
    '## Escalated Items Requiring Immediate Attention',
    ...(escalated.length > 0
      ? escalated.map((c) => c.toSummaryLine())
      : ['- None — all active complaints are within SLA thresholds.']),
    '',
    '## Pending Queue',
    ...(pending.length > 0 ? pending.map((c) => c.toSummaryLine()) : ['- Empty']),
    '',
    '## In-Progress Queue',
    ...(inProgress.length > 0 ? inProgress.map((c) => c.toSummaryLine()) : ['- Empty']),
    '',
    '## Recently Resolved',
    ...(resolved.length > 0 ? resolved.map((c) => c.toSummaryLine()) : ['- Empty']),
  ];

  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Admin API: fetch complaint categories asynchronously
  app.get('/api/admin/categories', (req: Request, res: Response) => {
    const store = readStore();
    const includeInactive = req.query.includeInactive === 'true';
    const items = includeInactive
      ? store.categories
      : store.categories.filter((c) => c.active);
    res.json({ categories: items });
  });

  app.post('/api/admin/categories', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const department =
      typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const slaHoursRaw = Number(req.body?.slaHours);

    if (name.length < 3 || name.length > 60) {
      res.status(400).json({ error: 'Category name must be 3–60 characters.' });
      return;
    }
    if (department.length < 3 || department.length > 60) {
      res.status(400).json({ error: 'Department must be 3–60 characters.' });
      return;
    }
    if (!Number.isFinite(slaHoursRaw) || slaHoursRaw < 1 || slaHoursRaw > 168) {
      res.status(400).json({ error: 'SLA hours must be between 1 and 168.' });
      return;
    }

    const store = readStore();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = `cat-${slug}-${Date.now().toString(36).slice(-4)}`;

    const newCategory: ComplaintCategory = {
      id,
      name,
      department,
      slaHours: Math.round(slaHoursRaw),
      active: true,
    };

    store.categories.push(newCategory);
    writeStore(store);
    res.status(201).json({ category: newCategory });
  });

  // Officers API with computed active caseload
  app.get('/api/officers', (_req: Request, res: Response) => {
    const store = readStore();
    const officers = store.officers.map((off) => {
      const officer = Officer.fromJSON(off);
      const activeCount = store.complaints.filter(
        (c) => c.assignedOfficer?.id === officer.id && c.status !== 'Resolved'
      ).length;
      return {
        ...officer.toJSON(),
        activeCount,
        canAcceptMore: officer.canAcceptCase(activeCount),
      };
    });
    res.json({ officers });
  });

  // Complaints CRUD & Status/Assignment transitions
  app.get('/api/complaints', (_req: Request, res: Response) => {
    const store = readStore();
    const complaints = store.complaints.map((c) => Complaint.fromJSON(c).toJSON());
    res.json({ complaints });
  });

  app.post('/api/complaints', (req: Request, res: Response) => {
    const input = {
      subject: typeof req.body?.subject === 'string' ? req.body.subject : '',
      description:
        typeof req.body?.description === 'string' ? req.body.description : '',
      priority: typeof req.body?.priority === 'string' ? req.body.priority : '',
      categoryId:
        typeof req.body?.categoryId === 'string' ? req.body.categoryId : '',
      reporterName:
        typeof req.body?.reporterName === 'string' ? req.body.reporterName : '',
      reporterEmail:
        typeof req.body?.reporterEmail === 'string' ? req.body.reporterEmail : '',
    };

    const errors = validateComplaintForm(input);
    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Validation failed', fieldErrors: errors });
      return;
    }

    const store = readStore();
    const category = store.categories.find(
      (c) => c.id === input.categoryId.trim() && c.active
    );
    if (!category) {
      res.status(400).json({
        error: 'Selected category does not exist or is inactive.',
        fieldErrors: { categoryId: 'Please choose an active category.' },
      });
      return;
    }

    const seq = store.nextSequence;
    store.nextSequence += 1;

    const now = new Date();
    const priority = input.priority as PriorityLevel;
    const priorityFactor =
      priority === 'Critical'
        ? 0.5
        : priority === 'High'
          ? 0.75
          : priority === 'Medium'
            ? 1
            : 1.5;
    const slaMs = Math.max(2, category.slaHours * priorityFactor) * 3600 * 1000;
    const deadline = new Date(now.getTime() + slaMs);

    const complaint = new Complaint({
      id: `cmp-${seq}`,
      ticketNumber: `TCK-${seq}`,
      subject: input.subject.trim(),
      description: input.description.trim(),
      priority: ALLOWED_PRIORITIES.includes(priority) ? priority : 'Medium',
      categoryId: category.id,
      categoryName: category.name,
      reporterName: input.reporterName.trim(),
      reporterEmail: input.reporterEmail.trim(),
      status: Status.PENDING.code,
      assignedOfficer: null,
      assignmentReviewStatus: 'Unassigned',
      prBranch: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      slaDeadline: deadline.toISOString(),
    });

    store.complaints.unshift(complaint.toJSON());
    writeStore(store);
    res.status(201).json({ complaint: complaint.toJSON() });
  });

  app.patch('/api/complaints/:id/status', (req: Request, res: Response) => {
    const id = req.params.id;
    const nextStatusRaw =
      typeof req.body?.status === 'string' ? req.body.status : '';

    let targetStatus: Status;
    try {
      targetStatus = Status.fromString(nextStatusRaw);
    } catch {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }

    const store = readStore();
    const idx = store.complaints.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const complaint = Complaint.fromJSON(store.complaints[idx]);
    try {
      complaint.updateStatus(targetStatus);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Status update failed.',
      });
      return;
    }

    store.complaints[idx] = complaint.toJSON();
    writeStore(store);
    res.json({ complaint: complaint.toJSON() });
  });

  app.patch('/api/complaints/:id/assign', (req: Request, res: Response) => {
    const id = req.params.id;
    const officerId =
      typeof req.body?.officerId === 'string' ? req.body.officerId.trim() : '';

    const store = readStore();
    const idx = store.complaints.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const officerData = store.officers.find((o) => o.id === officerId);
    if (!officerData) {
      res.status(404).json({ error: 'Officer not found.' });
      return;
    }

    const complaint = Complaint.fromJSON(store.complaints[idx]);
    const officer = Officer.fromJSON(officerData);
    complaint.assignOfficer(officer, true);

    store.complaints[idx] = complaint.toJSON();
    writeStore(store);
    res.json({ complaint: complaint.toJSON() });
  });

  app.patch('/api/complaints/:id/approve-pr', (req: Request, res: Response) => {
    const id = req.params.id;
    const store = readStore();
    const idx = store.complaints.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const complaint = Complaint.fromJSON(store.complaints[idx]);
    try {
      complaint.approveAssignmentReview();
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to approve assignment.',
      });
      return;
    }

    store.complaints[idx] = complaint.toJSON();
    writeStore(store);
    res.json({ complaint: complaint.toJSON() });
  });

  app.get('/api/escalations', (_req: Request, res: Response) => {
    const store = readStore();
    const now = new Date();
    const alerts = store.complaints
      .map((c) => Complaint.fromJSON(c))
      .filter((c) => c.isEscalated(now))
      .map((c) => ({
        id: c.id,
        ticketNumber: c.ticketNumber,
        subject: c.subject,
        priority: c.priority,
        status: c.status.code,
        hoursOverdue: Math.abs(c.hoursRemaining(now)),
        assignedOfficer: c.assignedOfficer?.name ?? 'Unassigned',
        slaDeadline: c.slaDeadline,
      }));

    res.json({
      checkedAt: now.toISOString(),
      cronExpression: '*/15 * * * *',
      escalations: alerts,
    });
  });

  app.get('/api/summary', (_req: Request, res: Response) => {
    const store = readStore();
    const markdown = buildMarkdownSummary(store);
    res.json({
      generatedAt: new Date().toISOString(),
      markdown,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResolveDesk server listening on http://localhost:${PORT}`);
  });
}

startServer();
