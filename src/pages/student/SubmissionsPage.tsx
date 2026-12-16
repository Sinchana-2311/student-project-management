import React, { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormInput, FormSelect, FormTextarea } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, Submission } from '../../types';
import { downloadSubmissionDocument } from '../../utils/downloadHelper';
import {
  extractApiError,
  formatBytes,
  formatShortDate,
  isSafeExternalUrl,
} from '../../utils/projectMetrics';

export function SubmissionsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [projectId, setProjectId] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, subRes] = await Promise.all([
        apiClient.get('/projects'),
        apiClient.get('/submissions'),
      ]);
      const loadedProjects: Project[] = projRes.data.data || [];
      setProjects(loadedProjects);
      setSubmissions(subRes.data.data || []);
      if (loadedProjects.length > 0 && !projectId) {
        setProjectId(loadedProjects[0].id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load submissions.'));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!projectId) {
      setError('Select a project first.');
      return;
    }
    if (!file && !githubUrl.trim()) {
      setError('Attach a PDF/DOC/DOCX report or provide a GitHub repository URL.');
      return;
    }

    const formData = new FormData();
    formData.append('project_id', projectId);
    if (githubUrl.trim()) formData.append('github_url', githubUrl.trim());
    if (notes.trim()) formData.append('notes', notes.trim());
    if (file) formData.append('document', file);

    setSubmitting(true);
    try {
      await apiClient.post('/submissions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setGithubUrl('');
      setNotes('');
      setFile(null);
      const fileInput = document.getElementById('submission-file-input') as HTMLInputElement | null;
      if (fileInput) fileInput.value = '';
      setSuccess('Deliverable submitted for faculty review.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit deliverable.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Submissions">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[#E8E8E5] bg-white p-5 lg:col-span-5 h-fit">
          <h2 className="font-display text-base font-semibold text-[#252525]">
            Submit Project Deliverable
          </h2>
          <p className="mt-1 text-xs text-[#777777]">
            Upload a project report (PDF, DOC, DOCX up to 10 MB) and/or GitHub repository link.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

            <FormSelect
              label="Project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.length === 0 ? (
                <option value="">No projects available</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))
              )}
            </FormSelect>

            <div className="space-y-1.5">
              <label
                htmlFor="submission-file-input"
                className="block text-xs font-medium text-[#252525]"
              >
                Report Document (PDF, DOC, DOCX)
              </label>
              <input
                id="submission-file-input"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-2 text-xs text-[#252525] file:mr-3 file:rounded file:border-0 file:bg-[#F1F1EF] file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-[#252525]"
              />
            </div>

            <FormInput
              label="GitHub Repository URL"
              type="url"
              placeholder="https://github.com/org/repository"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />

            <FormTextarea
              label="Submission Notes"
              rows={3}
              placeholder="Summarize milestone progress or sections included in this submission..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <button
              type="submit"
              disabled={submitting || projects.length === 0}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Uploading...' : 'Submit for Review'}
            </button>
          </form>
        </section>

        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#252525]">
              Submission History
            </h2>
            <span className="text-xs text-[#777777] tabular-nums">
              {submissions.length} total
            </span>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading submissions..." />
          ) : submissions.length === 0 ? (
            <EmptyState
              title="No submissions yet"
              description="Upload your first project report or repository link using the form."
            />
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-lg border border-[#E8E8E5] bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#252525]">
                        {sub.project_title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#777777]">
                        Submitted by {sub.submitted_by_name} ·{' '}
                        <span className="tabular-nums">{formatShortDate(sub.submitted_at)}</span>
                      </div>
                    </div>
                    <StatusBadge status={sub.status} />
                  </div>

                  {sub.notes && <p className="text-xs text-[#555555]">{sub.notes}</p>}

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {sub.file_name && (
                      <button
                        type="button"
                        onClick={() => downloadSubmissionDocument(sub.id, sub.file_name)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-[#FAFAF9] px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F1F1EF]"
                      >
                        <Download className="h-3.5 w-3.5 text-[#777777]" />
                        <span>
                          {sub.file_name} ({formatBytes(sub.file_size)})
                        </span>
                      </button>
                    )}

                    {sub.github_url && isSafeExternalUrl(sub.github_url) && (
                      <a
                        href={sub.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F7F7F5]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#777777]" />
                        <span>GitHub Repository</span>
                      </a>
                    )}
                  </div>

                  {sub.feedback && sub.feedback.length > 0 && (
                    <div className="border-t border-[#E8E8E5] pt-3 space-y-2">
                      <div className="text-xs font-medium text-[#777777]">Faculty Feedback</div>
                      {sub.feedback.map((fb) => (
                        <div key={fb.id} className="rounded bg-[#FAFAF9] p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#252525]">{fb.faculty_name}</span>
                            <span className="text-[#777777] tabular-nums">
                              {formatShortDate(fb.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 text-[#555555]">{fb.comments}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
