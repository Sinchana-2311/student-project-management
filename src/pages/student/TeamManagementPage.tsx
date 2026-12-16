import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { ConfirmationDialog } from '../../components/ConfirmationDialog';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormInput, FormSelect } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Team, TeamMember, UserProfile } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

export function TeamManagementPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [selectedInitialMembers, setSelectedInitialMembers] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const [addMemberTeam, setAddMemberTeam] = useState<Team | null>(null);
  const [memberToAdd, setMemberToAdd] = useState('');
  const [memberToRemove, setMemberToRemove] = useState<{ team: Team; member: TeamMember } | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [teamsRes, studentsRes] = await Promise.all([
        apiClient.get('/teams'),
        apiClient.get('/auth/directory?role=student'),
      ]);
      setTeams(teamsRes.data.data || []);
      setStudents(studentsRes.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load teams.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (teamName.trim().length < 2) {
      setError('Team name must be at least 2 characters.');
      return;
    }
    setCreating(true);
    try {
      await apiClient.post('/teams', {
        team_name: teamName.trim(),
        member_ids: selectedInitialMembers,
      });
      setTeamName('');
      setSelectedInitialMembers([]);
      setCreateOpen(false);
      setSuccess('Project team created.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to create team.'));
    } finally {
      setCreating(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMemberTeam || !memberToAdd) return;
    setError(null);
    setMutating(true);
    try {
      await apiClient.post(`/teams/${addMemberTeam.id}/members`, {
        student_id: memberToAdd,
      });
      setAddMemberTeam(null);
      setMemberToAdd('');
      setSuccess('Student added to team.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to add student to team.'));
    } finally {
      setMutating(false);
    }
  };

  const handleAssignLeader = async (teamId: string, leaderId: string) => {
    setError(null);
    try {
      await apiClient.put(`/teams/${teamId}`, { leader_id: leaderId });
      setSuccess('Team leader updated.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update team leader.'));
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    setMutating(true);
    setError(null);
    try {
      await apiClient.delete(
        `/teams/${memberToRemove.team.id}/members/${memberToRemove.member.student_id}`
      );
      setMemberToRemove(null);
      setSuccess('Team member removed.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to remove member.'));
    } finally {
      setMutating(false);
    }
  };

  return (
    <DashboardLayout title="Team Management">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-[#252525]">
              Project Teams
            </h2>
            <p className="text-xs text-[#777777]">
              Organize student teams, designate team leaders, and manage project memberships.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap shrink-0"
          >
            Create Team
          </button>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading teams..." />
        ) : teams.length === 0 ? (
          <EmptyState
            title="No teams yet"
            description="Create a project team to collaborate with classmates and assign shared tasks."
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
              >
                Create First Team
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            {teams.map((team) => {
              const isLeaderOrAdmin = user?.id === team.leader_id || user?.role === 'admin';
              const existingIds = new Set(team.members.map((m) => m.student_id));
              const availableStudents = students.filter((s) => !existingIds.has(s.id));

              return (
                <section
                  key={team.id}
                  className="rounded-lg border border-[#E8E8E5] bg-white p-5"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-[#E8E8E5] pb-4 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#252525]">
                        {team.team_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#777777]">
                        Leader: <span className="text-[#252525]">{team.leader?.full_name}</span> ·{' '}
                        {team.members.length} members · Created {formatShortDate(team.created_at)}
                      </p>
                    </div>

                    {isLeaderOrAdmin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Assign leader for ${team.team_name}`}
                          value={team.leader_id}
                          onChange={(e) => handleAssignLeader(team.id, e.target.value)}
                          className="rounded-md border border-[#E8E8E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525]"
                        >
                          {team.members.map((m) => (
                            <option key={m.student_id} value={m.student_id}>
                              Leader: {m.full_name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setAddMemberTeam(team);
                            setMemberToAdd(availableStudents[0]?.id || '');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5] whitespace-nowrap"
                        >
                          <UserPlus className="h-3.5 w-3.5 text-[#777777]" />
                          <span>Add Member</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 divide-y divide-[#E8E8E5]">
                    {team.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#252525]">
                              {member.full_name}
                            </span>
                            {member.student_id === team.leader_id && (
                              <span className="rounded border border-[#D6D6D1] bg-[#F1F1EF] px-1.5 py-0.5 text-[11px] font-medium text-[#252525]">
                                Team Leader
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#777777]">
                            {member.email} · {member.department || 'General'}
                          </div>
                        </div>
                        {isLeaderOrAdmin && member.student_id !== team.leader_id && (
                          <button
                            type="button"
                            onClick={() => setMemberToRemove({ team, member })}
                            aria-label={`Remove ${member.full_name} from ${team.team_name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E8E8E5] text-[#777777] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Project Team"
        description="You will be assigned as the initial team leader."
      >
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <FormInput
            label="Team Name"
            placeholder="e.g. Team Aurora"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#252525]">
              Add Student Members (Optional)
            </span>
            <div className="max-h-40 overflow-y-auto rounded-md border border-[#E8E8E5] divide-y divide-[#E8E8E5]">
              {students
                .filter((s) => s.id !== user?.id)
                .map((student) => {
                  const checked = selectedInitialMembers.includes(student.id);
                  return (
                    <label
                      key={student.id}
                      className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAFAF9]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedInitialMembers((prev) =>
                            checked
                              ? prev.filter((id) => id !== student.id)
                              : [...prev, student.id]
                          );
                        }}
                      />
                      <span className="font-medium text-[#252525]">{student.full_name}</span>
                      <span className="text-[#777777]">{student.email}</span>
                    </label>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Team'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(addMemberTeam)}
        onClose={() => setAddMemberTeam(null)}
        title={`Add Member to ${addMemberTeam?.team_name || ''}`}
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          {addMemberTeam &&
          students.filter((s) => !addMemberTeam.members.some((m) => m.student_id === s.id))
            .length === 0 ? (
            <p className="text-xs text-[#777777]">
              All registered students are already members of this team.
            </p>
          ) : (
            <FormSelect
              label="Select Student"
              value={memberToAdd}
              onChange={(e) => setMemberToAdd(e.target.value)}
            >
              {addMemberTeam &&
                students
                  .filter((s) => !addMemberTeam.members.some((m) => m.student_id === s.id))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.email})
                    </option>
                  ))}
            </FormSelect>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddMemberTeam(null)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutating || !memberToAdd}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {mutating ? 'Adding...' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        title="Remove Team Member"
        message={`Remove ${memberToRemove?.member.full_name || 'this student'} from ${
          memberToRemove?.team.team_name || 'the team'
        }?`}
        confirmLabel="Remove Member"
        loading={mutating}
      />
    </DashboardLayout>
  );
}
