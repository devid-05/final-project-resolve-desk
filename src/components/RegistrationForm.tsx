import React, { useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  ALLOWED_PRIORITIES,
  ComplaintCategory,
  ComplaintFormInput,
  validateComplaintForm,
} from '../models/ComplaintSystem';

interface RegistrationFormProps {
  categories: ComplaintCategory[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  onRetryCategories: () => void;
  onSubmitComplaint: (input: ComplaintFormInput) => Promise<string>;
}

const INITIAL_FORM: ComplaintFormInput = {
  subject: '',
  description: '',
  priority: '',
  categoryId: '',
  reporterName: '',
  reporterEmail: '',
};

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  categories,
  categoriesLoading,
  categoriesError,
  onRetryCategories,
  onSubmitComplaint,
}) => {
  const [form, setForm] = useState<ComplaintFormInput>(INITIAL_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const clientErrors = validateComplaintForm(form);

  const getFieldError = (field: keyof ComplaintFormInput): string | undefined => {
    if (serverErrors[field]) return serverErrors[field];
    if (touched[field]) return clientErrors[field];
    return undefined;
  };

  const handleFieldChange = (
    field: keyof ComplaintFormInput,
    value: string
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setServerErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleBlur = (field: keyof ComplaintFormInput) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitBanner(null);

    const allTouched: Record<string, boolean> = {
      subject: true,
      description: true,
      priority: true,
      categoryId: true,
      reporterName: true,
      reporterEmail: true,
    };
    setTouched(allTouched);

    const validationErrors = validateComplaintForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitBanner({
        type: 'error',
        message: 'Please correct the highlighted fields before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const ticketNumber = await onSubmitComplaint(form);
      setForm(INITIAL_FORM);
      setTouched({});
      setServerErrors({});
      setSubmitBanner({
        type: 'success',
        message: `Complaint ${ticketNumber} registered and added to the Pending triage column.`,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to register complaint.';
      setSubmitBanner({ type: 'error', message });
    } finally {
      setSubmitting(false);
    }
  };

  const subjectErr = getFieldError('subject');
  const descErr = getFieldError('description');
  const priorityErr = getFieldError('priority');
  const categoryErr = getFieldError('categoryId');
  const nameErr = getFieldError('reporterName');
  const emailErr = getFieldError('reporterEmail');

  return (
    <section
      aria-labelledby="register-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm"
    >
      <div className="mb-6 flex flex-col gap-2 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2
            id="register-heading"
            className="text-xl font-semibold tracking-tight text-slate-900"
          >
            Register a New Complaint
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Categories are fetched asynchronously from the Admin API. Subject, description, and priority are validated before submission.
          </p>
        </div>
        <span className="text-xs text-slate-500 tabular-numerals">
          Initial state: Pending
        </span>
      </div>

      {submitBanner && (
        <div
          role="status"
          className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            submitBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {submitBanner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          )}
          <span>{submitBanner.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="bs-row">
          {/* Subject */}
          <div className="bs-col-12 bs-col-md-8">
            <label htmlFor="complaint-subject" className="form-label">
              Complaint Subject
            </label>
            <input
              id="complaint-subject"
              name="subject"
              type="text"
              value={form.subject}
              onChange={(e) => handleFieldChange('subject', e.target.value)}
              onBlur={() => handleBlur('subject')}
              placeholder="e.g., Packet loss on East Wing gateway switches"
              aria-invalid={Boolean(subjectErr)}
              aria-describedby={subjectErr ? 'subject-error' : 'subject-help'}
              className={`form-control ${
                subjectErr
                  ? 'is-invalid'
                  : touched.subject && !clientErrors.subject
                    ? 'is-valid'
                    : ''
              }`}
            />
            {subjectErr ? (
              <span id="subject-error" className="invalid-feedback">
                {subjectErr}
              </span>
            ) : (
              <span id="subject-help" className="mt-1 block text-xs text-slate-500">
                Concise summary (5–120 characters).
              </span>
            )}
          </div>

          {/* Priority */}
          <div className="bs-col-12 bs-col-md-4">
            <label htmlFor="complaint-priority" className="form-label">
              Priority Level
            </label>
            <select
              id="complaint-priority"
              name="priority"
              value={form.priority}
              onChange={(e) => handleFieldChange('priority', e.target.value)}
              onBlur={() => handleBlur('priority')}
              aria-invalid={Boolean(priorityErr)}
              aria-describedby={priorityErr ? 'priority-error' : undefined}
              className={`form-select ${
                priorityErr
                  ? 'is-invalid'
                  : touched.priority && !clientErrors.priority
                    ? 'is-valid'
                    : ''
              }`}
            >
              <option value="">Select priority...</option>
              {ALLOWED_PRIORITIES.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
            {priorityErr && (
              <span id="priority-error" className="invalid-feedback">
                {priorityErr}
              </span>
            )}
          </div>

          {/* Async Category from Admin API */}
          <div className="bs-col-12 bs-col-md-6">
            <div className="flex items-center justify-between">
              <label htmlFor="complaint-category" className="form-label">
                Complaint Category
              </label>
              {categoriesError && (
                <button
                  type="button"
                  onClick={onRetryCategories}
                  className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry fetch
                </button>
              )}
            </div>
            {categoriesLoading ? (
              <div className="h-10 w-full rounded-lg bg-slate-100 animate-pulse" />
            ) : (
              <select
                id="complaint-category"
                name="categoryId"
                value={form.categoryId}
                onChange={(e) => handleFieldChange('categoryId', e.target.value)}
                onBlur={() => handleBlur('categoryId')}
                aria-invalid={Boolean(categoryErr)}
                aria-describedby={categoryErr ? 'category-error' : undefined}
                className={`form-select ${
                  categoryErr
                    ? 'is-invalid'
                    : touched.categoryId && !clientErrors.categoryId
                      ? 'is-valid'
                      : ''
                }`}
              >
                <option value="">Select category from Admin API...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.department} · {cat.slaHours}h SLA)
                  </option>
                ))}
              </select>
            )}
            {categoryErr && (
              <span id="category-error" className="invalid-feedback">
                {categoryErr}
              </span>
            )}
          </div>

          {/* Reporter Name */}
          <div className="bs-col-12 bs-col-md-6">
            <label htmlFor="reporter-name" className="form-label">
              Reporter Name
            </label>
            <input
              id="reporter-name"
              name="reporterName"
              type="text"
              value={form.reporterName}
              onChange={(e) => handleFieldChange('reporterName', e.target.value)}
              onBlur={() => handleBlur('reporterName')}
              placeholder="Your full name"
              aria-invalid={Boolean(nameErr)}
              aria-describedby={nameErr ? 'name-error' : undefined}
              className={`form-control ${
                nameErr
                  ? 'is-invalid'
                  : touched.reporterName && !clientErrors.reporterName
                    ? 'is-valid'
                    : ''
              }`}
            />
            {nameErr && (
              <span id="name-error" className="invalid-feedback">
                {nameErr}
              </span>
            )}
          </div>

          {/* Reporter Email */}
          <div className="bs-col-12 bs-col-md-6">
            <label htmlFor="reporter-email" className="form-label">
              Reporter Email
            </label>
            <input
              id="reporter-email"
              name="reporterEmail"
              type="email"
              value={form.reporterEmail}
              onChange={(e) => handleFieldChange('reporterEmail', e.target.value)}
              onBlur={() => handleBlur('reporterEmail')}
              placeholder="name@organization.org"
              aria-invalid={Boolean(emailErr)}
              aria-describedby={emailErr ? 'email-error' : undefined}
              className={`form-control ${
                emailErr
                  ? 'is-invalid'
                  : touched.reporterEmail && !clientErrors.reporterEmail
                    ? 'is-valid'
                    : ''
              }`}
            />
            {emailErr && (
              <span id="email-error" className="invalid-feedback">
                {emailErr}
              </span>
            )}
          </div>

          {/* Description */}
          <div className="bs-col-12">
            <div className="flex items-center justify-between">
              <label htmlFor="complaint-description" className="form-label">
                Detailed Description
              </label>
              <span className="mb-1 text-xs text-slate-500 tabular-numerals">
                {form.description.trim().length} / 2000 chars
              </span>
            </div>
            <textarea
              id="complaint-description"
              name="description"
              rows={4}
              value={form.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              onBlur={() => handleBlur('description')}
              placeholder="Describe affected systems, observed impact, location, and steps already taken..."
              aria-invalid={Boolean(descErr)}
              aria-describedby={descErr ? 'desc-error' : 'desc-help'}
              className={`form-control ${
                descErr
                  ? 'is-invalid'
                  : touched.description && !clientErrors.description
                    ? 'is-valid'
                    : ''
              }`}
            />
            {descErr ? (
              <span id="desc-error" className="invalid-feedback">
                {descErr}
              </span>
            ) : (
              <span id="desc-help" className="mt-1 block text-xs text-slate-500">
                Minimum 20 characters required for officer triage.
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => {
              setForm(INITIAL_FORM);
              setTouched({});
              setServerErrors({});
              setSubmitBanner(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Reset Form
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {submitting ? 'Submitting...' : 'Submit Complaint'}
          </button>
        </div>
      </form>
    </section>
  );
};
