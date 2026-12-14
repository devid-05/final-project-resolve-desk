export type StatusCode = 'Pending' | 'In-Progress' | 'Resolved';
export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type AssignmentReviewStatus = 'Unassigned' | 'Pending PR Review' | 'Approved';

export interface ComplaintCategory {
  id: string;
  name: string;
  department: string;
  slaHours: number;
  active: boolean;
}

export interface OfficerData {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string;
  avatarUrl: string;
  maxActiveCases: number;
}

export interface ComplaintData {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  priority: PriorityLevel;
  categoryId: string;
  categoryName: string;
  reporterName: string;
  reporterEmail: string;
  status: StatusCode;
  assignedOfficer: OfficerData | null;
  assignmentReviewStatus: AssignmentReviewStatus;
  prBranch: string | null;
  createdAt: string;
  updatedAt: string;
  slaDeadline: string;
}

export interface ComplaintFormInput {
  subject: string;
  description: string;
  priority: string;
  categoryId: string;
  reporterName: string;
  reporterEmail: string;
}

export class Status {
  readonly code: StatusCode;
  readonly label: string;
  readonly cardGradientClass: string;
  readonly sortOrder: number;

  private constructor(
    code: StatusCode,
    label: string,
    cardGradientClass: string,
    sortOrder: number
  ) {
    this.code = code;
    this.label = label;
    this.cardGradientClass = cardGradientClass;
    this.sortOrder = sortOrder;
  }

  static readonly PENDING = new Status(
    'Pending',
    'Pending',
    'complaint-card--pending',
    1
  );
  static readonly IN_PROGRESS = new Status(
    'In-Progress',
    'In-Progress',
    'complaint-card--in-progress',
    2
  );
  static readonly RESOLVED = new Status(
    'Resolved',
    'Resolved',
    'complaint-card--resolved',
    3
  );

  static all(): Status[] {
    return [Status.PENDING, Status.IN_PROGRESS, Status.RESOLVED];
  }

  static fromString(value: string): Status {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'pending') return Status.PENDING;
    if (normalized === 'in-progress' || normalized === 'in progress') {
      return Status.IN_PROGRESS;
    }
    if (normalized === 'resolved') return Status.RESOLVED;
    throw new Error(`Unsupported complaint status: "${value}"`);
  }

  equals(other: Status): boolean {
    return this.code === other.code;
  }

  canTransitionTo(next: Status): boolean {
    if (this.equals(next)) return false;
    return (
      next.code === 'Pending' ||
      next.code === 'In-Progress' ||
      next.code === 'Resolved'
    );
  }

  getAvailableTransitions(): Status[] {
    return Status.all().filter((candidate) => !candidate.equals(this));
  }

  toString(): string {
    return this.code;
  }
}

export class Officer {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly department: string;
  readonly email: string;
  readonly avatarUrl: string;
  readonly maxActiveCases: number;

  constructor(data: OfficerData) {
    this.id = data.id;
    this.name = data.name;
    this.role = data.role;
    this.department = data.department;
    this.email = data.email;
    this.avatarUrl = data.avatarUrl;
    this.maxActiveCases = data.maxActiveCases;
  }

  canAcceptCase(currentActiveCases: number): boolean {
    return currentActiveCases < this.maxActiveCases;
  }

  getInitials(): string {
    const parts = this.name.trim().split(/\s+/);
    if (parts.length === 0) return 'OF';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  toJSON(): OfficerData {
    return {
      id: this.id,
      name: this.name,
      role: this.role,
      department: this.department,
      email: this.email,
      avatarUrl: this.avatarUrl,
      maxActiveCases: this.maxActiveCases,
    };
  }

  static fromJSON(data: OfficerData): Officer {
    return new Officer(data);
  }
}

export class Complaint {
  readonly id: string;
  readonly ticketNumber: string;
  subject: string;
  description: string;
  priority: PriorityLevel;
  categoryId: string;
  categoryName: string;
  reporterName: string;
  reporterEmail: string;
  private _status: Status;
  private _assignedOfficer: Officer | null;
  assignmentReviewStatus: AssignmentReviewStatus;
  prBranch: string | null;
  readonly createdAt: string;
  updatedAt: string;
  readonly slaDeadline: string;

  constructor(data: ComplaintData) {
    this.id = data.id;
    this.ticketNumber = data.ticketNumber;
    this.subject = data.subject;
    this.description = data.description;
    this.priority = data.priority;
    this.categoryId = data.categoryId;
    this.categoryName = data.categoryName;
    this.reporterName = data.reporterName;
    this.reporterEmail = data.reporterEmail;
    this._status = Status.fromString(data.status);
    this._assignedOfficer = data.assignedOfficer
      ? Officer.fromJSON(data.assignedOfficer)
      : null;
    this.assignmentReviewStatus = data.assignmentReviewStatus;
    this.prBranch = data.prBranch;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
    this.slaDeadline = data.slaDeadline;
  }

  get status(): Status {
    return this._status;
  }

  get assignedOfficer(): Officer | null {
    return this._assignedOfficer;
  }

  updateStatus(nextStatus: Status): void {
    if (!this._status.canTransitionTo(nextStatus)) {
      throw new Error(
        `Cannot transition complaint ${this.ticketNumber} from ${this._status.code} to ${nextStatus.code}`
      );
    }
    this._status = nextStatus;
    this.updatedAt = new Date().toISOString();
  }

  assignOfficer(officer: Officer, requirePrReview = true): void {
    this._assignedOfficer = officer;
    this.assignmentReviewStatus = requirePrReview ? 'Pending PR Review' : 'Approved';
    this.prBranch = `feature/officer-assign-${this.ticketNumber.toLowerCase()}`;
    this.updatedAt = new Date().toISOString();
  }

  approveAssignmentReview(): void {
    if (!this._assignedOfficer) {
      throw new Error(`No officer assigned to ${this.ticketNumber}`);
    }
    this.assignmentReviewStatus = 'Approved';
    this.updatedAt = new Date().toISOString();
  }

  isEscalated(now = new Date()): boolean {
    if (this._status.equals(Status.RESOLVED)) {
      return false;
    }
    return now.getTime() > new Date(this.slaDeadline).getTime();
  }

  hoursRemaining(now = new Date()): number {
    const diffMs = new Date(this.slaDeadline).getTime() - now.getTime();
    return Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;
  }

  toSummaryLine(): string {
    const assignee = this._assignedOfficer ? this._assignedOfficer.name : 'Unassigned';
    return `- [${this.ticketNumber}] (${this.status.code} | ${this.priority}) ${this.subject} — ${this.categoryName} · Officer: ${assignee}`;
  }

  toJSON(): ComplaintData {
    return {
      id: this.id,
      ticketNumber: this.ticketNumber,
      subject: this.subject,
      description: this.description,
      priority: this.priority,
      categoryId: this.categoryId,
      categoryName: this.categoryName,
      reporterName: this.reporterName,
      reporterEmail: this.reporterEmail,
      status: this._status.code,
      assignedOfficer: this._assignedOfficer ? this._assignedOfficer.toJSON() : null,
      assignmentReviewStatus: this.assignmentReviewStatus,
      prBranch: this.prBranch,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      slaDeadline: this.slaDeadline,
    };
  }

  static fromJSON(data: ComplaintData): Complaint {
    return new Complaint(data);
  }
}

export const ALLOWED_PRIORITIES: PriorityLevel[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
];

export function validateComplaintForm(
  input: ComplaintFormInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  const subject = input.subject.trim();
  const description = input.description.trim();
  const reporterName = input.reporterName.trim();
  const reporterEmail = input.reporterEmail.trim();

  if (!subject) {
    errors.subject = 'Complaint subject is required.';
  } else if (subject.length < 5) {
    errors.subject = 'Subject must be at least 5 characters.';
  } else if (subject.length > 120) {
    errors.subject = 'Subject cannot exceed 120 characters.';
  }

  if (!description) {
    errors.description = 'Complaint description is required.';
  } else if (description.length < 20) {
    errors.description = 'Description must be at least 20 characters for triage.';
  } else if (description.length > 2000) {
    errors.description = 'Description cannot exceed 2000 characters.';
  }

  if (!ALLOWED_PRIORITIES.includes(input.priority as PriorityLevel)) {
    errors.priority = 'Select a valid priority (Low, Medium, High, or Critical).';
  }

  if (!input.categoryId.trim()) {
    errors.categoryId = 'Select a complaint category.';
  }

  if (!reporterName || reporterName.length < 2) {
    errors.reporterName = 'Enter your full name (at least 2 characters).';
  }

  if (!reporterEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) {
    errors.reporterEmail = 'Enter a valid email address for status updates.';
  }

  return errors;
}
