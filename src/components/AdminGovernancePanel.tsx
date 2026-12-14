import React, { useState } from 'react';
import { GitPullRequest, Plus, Check } from 'lucide-react';
import {
  Complaint,
  ComplaintCategory,
  Officer,
} from '../models/ComplaintSystem';

interface AdminGovernancePanelProps {
  categories: ComplaintCategory[];
  officers: (Officer & { activeCount: number; canAcceptMore: boolean })[];
  complaints: Complaint[];
  onCreateCategory: (payload: {
    name: string;
    department: string;
    slaHours: number;
  }) => Promise<void>;
  onApproveAssignmentPr: (complaintId: string) => Promise<void>;
}

export const AdminGovernancePanel: React.FC<AdminGovernancePanelProps> = ({
  categories,
  officers,
  complaints,
  onCreateCategory,
  onApproveAssignmentPr,
}) => {
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [slaHours, setSlaHours] = useState('8');
  const [catError, setCatError] = useState<string | null>(null);
  const [savingCat, setSavingCat] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const pendingReviews = complaints.filter(
    (c) => c.assignmentReviewStatus === 'Pending PR Review'
  );

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    const parsedSla = Number(slaHours);
    if (name.trim().length < 3 || department.trim().length < 3) {
      setCatError('Category name and department must be at least 3 characters.');
      return;
    }
    if (!Number.isFinite(parsedSla) || parsedSla < 1 || parsedSla > 168) {
      setCatError('SLA target must be between 1 and 168 hours.');
      return;
    }

    setSavingCat(true);
    try {
      await onCreateCategory({
        name: name.trim(),
        department: department.trim(),
        slaHours: parsedSla,
      });
      setName('');
      setDepartment('');
      setSlaHours('8');
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Unable to save category.'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleApprove = async (id: string) => {
    setApprovingId(id);
    try {
      await onApproveAssignmentPr(id);
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <section aria-labelledby="governance-heading" className="space-y-8">
      <div>
        <h2
          id="governance-heading"
          className="text-xl font-semibold tracking-tight text-slate-900"
        >
          Admin Categories & Officer Assignment Review
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage categories served by the Admin API and review officer assignment pull requests.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Admin Categories API Manager */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              Admin API Categories
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Endpoint: <code className="font-mono text-slate-700">/api/admin/categories</code>
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 text-right">SLA Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {cat.name}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      {cat.department}
                    </td>
                    <td className="py-2.5 text-right tabular-numerals text-slate-700">
                      {cat.slaHours}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddCategory}
            className="border-t border-slate-200 pt-4 space-y-3"
          >
            <h4 className="text-sm font-semibold text-slate-800">
              Add Category to Admin API
            </h4>
            {catError && (
              <p className="text-xs font-medium text-red-700">{catError}</p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Category name"
                aria-label="New category name"
                className="form-control text-sm"
              />
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department"
                aria-label="Department"
                className="form-control text-sm"
              />
              <input
                type="number"
                min={1}
                max={168}
                value={slaHours}
                onChange={(e) => setSlaHours(e.target.value)}
                placeholder="SLA hours"
                aria-label="SLA hours"
                className="form-control text-sm tabular-numerals"
              />
            </div>
            <button
              type="submit"
              disabled={savingCat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {savingCat ? 'Saving...' : 'Add Category'}
            </button>
          </form>
        </div>

        {/* Officer Roster & PR Assignment Review */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Active Officer Roster
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Backed by the TypeScript <code className="font-mono text-slate-700">Officer</code> class
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {officers.map((officer) => (
                <div
                  key={officer.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={officer.avatarUrl}
                      alt={officer.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {officer.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {officer.role} · {officer.department}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="tabular-numerals text-sm font-semibold text-slate-900">
                      {officer.activeCount} / {officer.maxActiveCases}
                    </p>
                    <p className="text-[11px] text-slate-500">Active cases</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Officer Assignment PR Review Queue
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Peer review gate before merging officer assignment branches
                </p>
              </div>
              <span className="tabular-numerals text-sm font-semibold text-slate-700">
                {pendingReviews.length} open
              </span>
            </div>

            {pendingReviews.length === 0 ? (
              <p className="text-sm text-slate-600 py-2">
                All current officer assignments have been reviewed and approved.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingReviews.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <GitPullRequest className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                        <span className="font-mono text-slate-700 truncate">
                          {item.prBranch}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.ticketNumber}: {item.subject}
                      </p>
                      <p className="text-xs text-slate-600">
                        Proposed assignee: {item.assignedOfficer?.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={approvingId === item.id}
                      onClick={() => handleApprove(item.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {approvingId === item.id ? 'Approving...' : 'Approve PR'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
