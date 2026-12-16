import { apiClient } from '../services/api';

export async function downloadSubmissionDocument(submissionId: string, fileName: string) {
  const response = await apiClient.get(`/submissions/${submissionId}/download`, {
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName || 'project-document.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
