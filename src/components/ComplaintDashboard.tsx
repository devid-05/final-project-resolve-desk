import React, { useState } from 'react';
import { Search, ArrowRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import {
  ALLOWED_PRIORITIES,
  Complaint,
  ComplaintCategory,
  Officer,
  PriorityLevel,
  Status,
  StatusCode,
} from '../models/ComplaintSystem';

interface ComplaintDashboardProps {
  complaints: Complaint[];
  categories: ComplaintCategory[];
  officers: Officer[];
  loading: boolean;
  onStatusChange: (complaintId: string, nextStatus: StatusCode) => Promise<void>;
  onAssignOfficer: (complaintId: string, officerId: string) => Promise<void>;
  onOpenRegister: () => void;
}

function formatRelativeHours(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const hours = Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function priorityColorClass(priority: PriorityLevel): string {
  switch (priority) {
    case 'Critical':
      return 'text-[#B91C1C] font-semibold';
    case 'High':
      return 'text-[#B45309] font-semibold';
    case 'Medium':
      return 'text-[#1D4ED8] font-medium';
    case 'Low':
      return 'text-[#475569] font-medium';
  }
}

function OfficerAvatar({ officer }: { officer: Officer | null }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!officer) {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-600 shrink-0"
        aria-hidden="true"
      >
        --
      </span>
    );
  }

  if (imgFailed || !officer.avatarUrl) {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-[11px] font-semibold text-white shrink-0"
        title={officer.name}
      >
        {officer.getInitials()}
      </span>
    );
  }

  return (
    <img
      src={officer.avatarUrl}
      alt={officer.name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="h-7 w-7 rounded-full object-cover border border-slate-200 shrink-0"
    />
  );
}

export const ComplaintDashboard: React.FC<ComplaintDashboardProps> = ({
  complaints,
  categories,
  officers,
  loading,
  onStatusChange,
  onAssignOfficer,
  onOpenRegister,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredComplaints = complaints.filter((item) => {
    const matchesPriority =
      priorityFilter === 'All' || item.priority === priorityFilter;
    const matchesCategory =
      categoryFilter === 'All' || item.categoryId === categoryFilter;
    const matchesSearch =
      !normalizedQuery ||
      item.subject.toLowerCase().includes(normalizedQuery) ||
      item.ticketNumber.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery) ||
      item.reporterName.toLowerCase().includes(normalizedQuery);
    return matchesPriority && matchesCategory && matchesSearch;
  });

  const handleStatusUpdate = async (id: string, nextStatus: StatusCode) => {
    setUpdatingId(id);
    try {
      await onStatusChange(id, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOfficerAssign = async (id: string, officerId: string) => {
    if (!officerId) return;
    setUpdatingId(id);
    try {
      await onAssignOfficer(id, officerId);
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: {
    status: Status;
    heading: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      status: Status.PENDING,
      heading: 'Pending',
      subtitle: 'Awaiting initial triage or assignment',
      icon: <Clock className="h-4 w-4 text-amber-700" aria-hidden="true" />,
    },
    {
      status: Status.IN_PROGRESS,
      heading: 'In-Progress',
      subtitle: 'Active investigation and resolution',
      icon: <ArrowRight className="h-4 w-4 text-blue-700" aria-hidden="true" />,
    },
    {
      status: Status.RESOLVED,
      heading: 'Resolved',
      subtitle: 'Verified complete and closed',
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />,
    },
  ];

  return (
    <section aria-labelledby="dashboard-heading" className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="dashboard-heading"
            className="text-xl font-semibold tracking-tight text-slate-900"
          >
            Complaints Triage Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Update complaint states directly in the DOM or assign an officer for pull-request review.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket or subject..."
              aria-label="Search complaints"
              className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Priority segmented filter bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4"
        role="group"
        aria-label="Filter complaints by priority"
      >
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['All', ...ALLOWED_PRIORITIES] as const).map((level) => {
            const active = priorityFilter === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setPriorityFilter(level)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level === 'All' ? 'All Priorities' : level}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 tabular-numerals">
          Showing {filteredComplaints.length} of {complaints.length} complaints
        </p>
      </div>

      {/* CSS Grid Dashboard: Pending / In-Progress / Resolved */}
      {loading ? (
        <div className="complaints-dashboard-grid" aria-busy="true">
          {[0, 1, 2].map((colIdx) => (
            <div
              key={colIdx}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4"
            >
              <div className="h-5 w-32 rounded bg-slate-200 animate-pulse" />
              <div className="h-36 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-36 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        <div className="complaints-dashboard-grid">
          {columns.map((col) => {
            const items = filteredComplaints.filter((c) =>
              c.status.equals(col.status)
            );
            return (
              <div
                key={col.status.code}
                data-status-column={col.status.code}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-4"
              >
                <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {col.icon}
                      <h3 className="text-base font-semibold text-slate-900">
                        {col.heading}
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {col.subtitle}
                    </p>
                  </div>
                  <span className="tabular-numerals text-sm font-semibold text-slate-700">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-6 text-center space-y-3">
                    <p className="text-sm text-slate-600">
                      No {col.heading.toLowerCase()} complaints match your current filter.
                    </p>
                    {col.status.equals(Status.PENDING) && (
                      <button
                        type="button"
                        onClick={onOpenRegister}
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        Register Complaint
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {items.map((complaint) => {
                      const escalated = complaint.isEscalated();
                      const hoursLeft = complaint.hoursRemaining();
                      const isBusy = updatingId === complaint.id;

                      return (
                        <article
                          key={complaint.id}
                          data-ticket={complaint.ticketNumber}
                          className={`complaint-card ${complaint.status.cardGradientClass} space-y-3`}
                        >
                          {/* Quiet unboxed metadata line */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="tabular-numerals font-semibold text-slate-800">
                                {complaint.ticketNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={priorityColorClass(complaint.priority)}>
                                {complaint.priority}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{complaint.categoryName}</span>
                            </div>
                            <span className="tabular-numerals text-slate-500">
                              {formatRelativeHours(complaint.createdAt)}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-[15px] font-semibold leading-snug text-slate-900">
                              {complaint.subject}
                            </h4>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 line-clamp-3">
                              {complaint.description}
                            </p>
                          </div>

                          {escalated && (
                            <div className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="tabular-numerals">
                                SLA overdue by {Math.abs(hoursLeft)}h — escalation alert active
                              </span>
                            </div>
                          )}

                          {/* Reporter & Officer Assignment */}
                          <div className="pt-2 border-t border-slate-200/70 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                              <span className="truncate">
                                Reporter: <strong className="font-medium text-slate-800">{complaint.reporterName}</strong>
                              </span>
                              <span className="tabular-numerals shrink-0 text-slate-500">
                                Status: {complaint.status.label}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <OfficerAvatar officer={complaint.assignedOfficer} />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-slate-800">
                                    {complaint.assignedOfficer
                                      ? complaint.assignedOfficer.name
                                      : 'Unassigned'}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {complaint.assignmentReviewStatus === 'Pending PR Review'
                                      ? `PR Review · ${complaint.prBranch}`
                                      : complaint.assignmentReviewStatus === 'Approved'
                                        ? 'Assignment approved'
                                        : 'Select officer below'}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Live DOM Controls: Status Updater & Officer Assigner */}
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <label className="block">
                                <span className="sr-only">
                                  Update status for {complaint.ticketNumber}
                                </span>
                                <select
                                  value={complaint.status.code}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    handleStatusUpdate(
                                      complaint.id,
                                      e.target.value as StatusCode
                                    )
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none disabled:opacity-60 cursor-pointer"
                                >
                                  <option value="Pending">Status: Pending</option>
                                  <option value="In-Progress">Status: In-Progress</option>
                                  <option value="Resolved">Status: Resolved</option>
                                </select>
                              </label>

                              <label className="block">
                                <span className="sr-only">
                                  Assign officer to {complaint.ticketNumber}
                                </span>
                                <select
                                  value={complaint.assignedOfficer?.id ?? ''}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    handleOfficerAssign(complaint.id, e.target.value)
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none disabled:opacity-60 cursor-pointer"
                                >
                                  <option value="">Assign officer...</option>
                                  {officers.map((off) => (
                                    <option key={off.id} value={off.id}>
                                      {off.name}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
