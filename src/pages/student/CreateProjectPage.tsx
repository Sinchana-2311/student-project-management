import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormInput, FormSelect, FormTextarea } from '../../components/FormInput';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Team } from '../../types';
import { extractApiError } from '../../utils/projectMetrics';

export function CreateProjectPage() {
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);
  const defaultDeadline = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const [teams, setTeams] = useState<Team[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [technologies, setTechnologies] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [status, setStatus] = useState<'planning' | 'active'>('active');
  const [teamId, setTeamId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .get('/teams')
      .then((res) => setTeams(res.data.data || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError('Project title must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Project description must be at least 10 characters.');
      return;
    }
    if (deadline < startDate) {
      setError('Project deadline must be on or after the start date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post('/projects', {
        title: title.trim(),
        description: description.trim(),
        technologies: technologies.trim(),
        start_date: startDate,
        deadline,
        status,
        team_id: teamId || null,
      });
      navigate(`/projects/${res.data.data.id}`);
    } catch (err) {
      setError(extractApiError(err, 'Unable to create project.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Create Project">
      <div className="mx-auto max-w-2xl rounded-lg border border-[#E8E8E5] bg-white p-6">
        <div className="border-b border-[#E8E8E5] pb-4">
          <h2 className="font-display text-base font-semibold text-[#252525]">
            New Academic Project
          </h2>
          <p className="mt-1 text-xs text-[#777777]">
            Define your project scope, technology stack, timeline, and optional team assignment.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <ErrorMessage message={error} onDismiss={() => setError(null)} />

          <FormInput
            label="Project Title"
            placeholder="e.g. Distributed Campus Energy Monitor"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <FormTextarea
            label="Project Description"
            rows={4}
            placeholder="Summarize the problem statement, objectives, and expected deliverables..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <FormInput
            label="Technologies Used"
            placeholder="e.g. React, Node.js, PostgreSQL, Supabase"
            value={technologies}
            onChange={(e) => setTechnologies(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
            <FormInput
              label="Deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormSelect
              label="Initial Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'planning' | 'active')}
            >
              <option value="planning">Planning</option>
              <option value="active">Active</option>
            </FormSelect>

            <FormSelect
              label="Project Team (Optional)"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
            >
              <option value="">Individual Project (No Team)</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.team_name} ({t.members.length} members)
                </option>
              ))}
            </FormSelect>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8E8E5]">
            <Link
              to="/projects"
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
