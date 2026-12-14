import React, { useCallback, useEffect, useState } from 'react';
import {
  Complaint,
  ComplaintCategory,
  ComplaintData,
  ComplaintFormInput,
  Officer,
  OfficerData,
  Status,
  StatusCode,
} from './models/ComplaintSystem';
import { ComplaintDashboard } from './components/ComplaintDashboard';
import { RegistrationForm } from './components/RegistrationForm';
import { AdminGovernancePanel } from './components/AdminGovernancePanel';
import {
  AutomationOpsPanel,
  EscalationItem,
} from './components/AutomationOpsPanel';

type ActiveSection = 'dashboard' | 'register' | 'governance' | 'automation';

type EnrichedOfficer = Officer & {
  activeCount: number;
  canAcceptMore: boolean;
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('dashboard');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [officers, setOfficers] = useState<EnrichedOfficer[]>([]);
  const [summaryMarkdown, setSummaryMarkdown] = useState('');
  const [summaryGeneratedAt, setSummaryGeneratedAt] = useState('');
  const [escalations, setEscalations] = useState<EscalationItem[]>([]);
  const [cronExpression, setCronExpression] = useState('*/15 * * * *');

  const [complaintsLoading, setComplaintsLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const fetchCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const res = await fetch('/api/admin/categories');
      if (!res.ok) throw new Error('Failed to load categories from Admin API.');
      const data = (await res.json()) as { categories: ComplaintCategory[] };
      setCategories(data.categories);
    } catch (err) {
      setCategoriesError(
        err instanceof Error ? err.message : 'Unable to reach Admin API.'
      );
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const fetchComplaints = useCallback(async () => {
    setComplaintsLoading(true);
    try {
      const res = await fetch('/api/complaints');
      if (!res.ok) throw new Error('Failed to load complaints.');
      const data = (await res.json()) as { complaints: ComplaintData[] };
      setComplaints(data.complaints.map((item) => Complaint.fromJSON(item)));
    } finally {
      setComplaintsLoading(false);
    }
  }, []);

  const fetchOfficers = useCallback(async () => {
    const res = await fetch('/api/officers');
    if (!res.ok) return;
    const data = (await res.json()) as {
      officers: (OfficerData & {
        activeCount: number;
        canAcceptMore: boolean;
      })[];
    };
    setOfficers(
      data.officers.map((raw) => {
        const instance = Officer.fromJSON(raw);
        return Object.assign(instance, {
          activeCount: raw.activeCount,
          canAcceptMore: raw.canAcceptMore,
        });
      })
    );
  }, []);

  const fetchSummary = useCallback(async () => {
    const res = await fetch('/api/summary');
    if (!res.ok) return;
    const data = (await res.json()) as {
      markdown: string;
      generatedAt: string;
    };
    setSummaryMarkdown(data.markdown);
    setSummaryGeneratedAt(data.generatedAt);
  }, []);

  const fetchEscalations = useCallback(async () => {
    const res = await fetch('/api/escalations');
    if (!res.ok) return;
    const data = (await res.json()) as {
      escalations: EscalationItem[];
      cronExpression: string;
    };
    setEscalations(data.escalations);
    setCronExpression(data.cronExpression);
  }, []);

  useEffect(() => {
    void fetchCategories();
    void fetchComplaints();
    void fetchOfficers();
    void fetchSummary();
    void fetchEscalations();
  }, [
    fetchCategories,
    fetchComplaints,
    fetchOfficers,
    fetchSummary,
    fetchEscalations,
  ]);

  const handleSubmitComplaint = async (
    input: ComplaintFormInput
  ): Promise<string> => {
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const payload = (await res.json()) as {
      complaint?: ComplaintData;
      error?: string;
    };
    if (!res.ok || !payload.complaint) {
      throw new Error(payload.error || 'Submission failed.');
    }

    const created = Complaint.fromJSON(payload.complaint);
    setComplaints((prev) => [created, ...prev]);
    setLiveAnnouncement(
      `Registered ${created.ticketNumber} in the Pending column.`
    );
    void fetchSummary();
    void fetchEscalations();
    return created.ticketNumber;
  };

  const handleStatusChange = async (
    complaintId: string,
    nextStatus: StatusCode
  ) => {
    const res = await fetch(`/api/complaints/${complaintId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const payload = (await res.json()) as {
      complaint?: ComplaintData;
      error?: string;
    };
    if (!res.ok || !payload.complaint) {
      throw new Error(payload.error || 'Status update failed.');
    }

    const updated = Complaint.fromJSON(payload.complaint);
    setComplaints((prev) =>
      prev.map((item) => (item.id === complaintId ? updated : item))
    );
    setLiveAnnouncement(
      `Updated ${updated.ticketNumber} status to ${updated.status.code} in the DOM.`
    );
    void fetchOfficers();
    void fetchSummary();
    void fetchEscalations();
  };

  const handleAssignOfficer = async (
    complaintId: string,
    officerId: string
  ) => {
    const res = await fetch(`/api/complaints/${complaintId}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ officerId }),
    });
    const payload = (await res.json()) as {
      complaint?: ComplaintData;
      error?: string;
    };
    if (!res.ok || !payload.complaint) {
      throw new Error(payload.error || 'Assignment failed.');
    }

    const updated = Complaint.fromJSON(payload.complaint);
    setComplaints((prev) =>
      prev.map((item) => (item.id === complaintId ? updated : item))
    );
    setLiveAnnouncement(
      `Assigned ${updated.assignedOfficer?.name ?? 'officer'} to ${updated.ticketNumber} (${updated.assignmentReviewStatus}).`
    );
    void fetchOfficers();
    void fetchSummary();
  };

  const handleCreateCategory = async (payload: {
    name: string;
    department: string;
    slaHours: number;
  }) => {
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      category?: ComplaintCategory;
      error?: string;
    };
    if (!res.ok || !data.category) {
      throw new Error(data.error || 'Failed to add category.');
    }
    setCategories((prev) => [...prev, data.category!]);
    setLiveAnnouncement(`Added category ${data.category.name} to Admin API.`);
  };

  const handleApproveAssignmentPr = async (complaintId: string) => {
    const res = await fetch(`/api/complaints/${complaintId}/approve-pr`, {
      method: 'PATCH',
    });
    const payload = (await res.json()) as {
      complaint?: ComplaintData;
      error?: string;
    };
    if (!res.ok || !payload.complaint) {
      throw new Error(payload.error || 'Approval failed.');
    }
    const updated = Complaint.fromJSON(payload.complaint);
    setComplaints((prev) =>
      prev.map((item) => (item.id === complaintId ? updated : item))
    );
    setLiveAnnouncement(
      `Approved officer assignment PR for ${updated.ticketNumber}.`
    );
  };

  const pendingCount = complaints.filter((c) =>
    c.status.equals(Status.PENDING)
  ).length;
  const inProgressCount = complaints.filter((c) =>
    c.status.equals(Status.IN_PROGRESS)
  ).length;
  const resolvedCount = complaints.filter((c) =>
    c.status.equals(Status.RESOLVED)
  ).length;
  const escalatedCount = complaints.filter((c) => c.isEscalated()).length;

  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'register', label: 'Register' },
    { id: 'governance', label: 'Categories' },
    { id: 'automation', label: 'Automation' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Top Bar Contract: 3 zones (Wordmark — 4 nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('dashboard');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ResolveDesk
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-blue-600 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('register')}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              New Complaint
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-6 py-2.5 text-xs font-medium"
        >
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  active
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8 space-y-8">
        {/* Live DOM announcement region for screen readers & status updates */}
        <div className="sr-only" aria-live="polite">
          {liveAnnouncement}
        </div>

        {/* Workspace Hero & 4-Column Operational KPI Strip */}
        <section aria-label="Complaint operations overview" className="space-y-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
                Complaint Registration & Officer Triage
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                Track incoming incidents across Pending, In-Progress, and Resolved queues, route officer assignment reviews, and monitor automated SLA escalations.
              </p>
            </div>
            {liveAnnouncement && (
              <p className="text-xs font-medium text-blue-700">
                {liveAnnouncement}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">Total Complaints</p>
              <p className="tabular-numerals text-2xl font-bold text-slate-900">
                {complaints.length}
              </p>
              <p className="text-xs text-slate-500">Active & archived</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">Pending Triage</p>
              <p className="tabular-numerals text-2xl font-bold text-amber-700">
                {pendingCount}
              </p>
              <p className="text-xs text-slate-500">Awaiting intake</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">In-Progress</p>
              <p className="tabular-numerals text-2xl font-bold text-blue-700">
                {inProgressCount}
              </p>
              <p className="text-xs text-slate-500">
                {resolvedCount} resolved to date
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">SLA Escalations</p>
              <p className="tabular-numerals text-2xl font-bold text-red-700">
                {escalatedCount}
              </p>
              <p className="text-xs text-slate-500">Checked every 15m via cron</p>
            </div>
          </div>
        </section>

        {/* Active Workspace View */}
        {activeSection === 'dashboard' && (
          <ComplaintDashboard
            complaints={complaints}
            categories={categories}
            officers={officers}
            loading={complaintsLoading}
            onStatusChange={handleStatusChange}
            onAssignOfficer={handleAssignOfficer}
            onOpenRegister={() => setActiveSection('register')}
          />
        )}

        {activeSection === 'register' && (
          <RegistrationForm
            categories={categories}
            categoriesLoading={categoriesLoading}
            categoriesError={categoriesError}
            onRetryCategories={() => void fetchCategories()}
            onSubmitComplaint={handleSubmitComplaint}
          />
        )}

        {activeSection === 'governance' && (
          <AdminGovernancePanel
            categories={categories}
            officers={officers}
            complaints={complaints}
            onCreateCategory={handleCreateCategory}
            onApproveAssignmentPr={handleApproveAssignmentPr}
          />
        )}

        {activeSection === 'automation' && (
          <AutomationOpsPanel
            summaryMarkdown={summaryMarkdown}
            summaryGeneratedAt={summaryGeneratedAt}
            escalations={escalations}
            cronExpression={cronExpression}
            onRefreshSummary={fetchSummary}
            onCheckEscalations={fetchEscalations}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>ResolveDesk Complaint Management Portal</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('dashboard')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('register')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Register Complaint
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('automation')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Automation & Cron
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
