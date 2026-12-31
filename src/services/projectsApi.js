import API from './api';

export const projectsApi = {
  getMyFlat: () => API.get('/projects/my-flat').then((r) => r.data),
  list: () => API.get('/projects').then((r) => r.data),
  get: (id) => API.get(`/projects/${encodeURIComponent(id)}`).then((r) => r.data),
  create: (payload) => API.post('/projects', payload).then((r) => r.data),
  update: (id, payload) => API.put(`/projects/${encodeURIComponent(id)}`, payload).then((r) => r.data),
  remove: (id) => API.delete(`/projects/${encodeURIComponent(id)}`).then((r) => r.data),

  addPhase: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/phases`, payload).then((r) => r.data),
  updatePhase: (projectId, phaseId, payload) =>
    API.put(`/projects/${encodeURIComponent(projectId)}/phases/${encodeURIComponent(phaseId)}`, payload).then((r) => r.data),
  deletePhase: (projectId, phaseId) =>
    API.delete(`/projects/${encodeURIComponent(projectId)}/phases/${encodeURIComponent(phaseId)}`).then((r) => r.data),

  addVendor: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/vendors`, payload).then((r) => r.data),
  updateVendor: (projectId, vendorId, payload) =>
    API.put(`/projects/${encodeURIComponent(projectId)}/vendors/${encodeURIComponent(vendorId)}`, payload).then((r) => r.data),
  deleteVendor: (projectId, vendorId) =>
    API.delete(`/projects/${encodeURIComponent(projectId)}/vendors/${encodeURIComponent(vendorId)}`).then((r) => r.data),

  addTask: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/tasks`, payload).then((r) => r.data),
  updateTask: (projectId, taskId, payload) =>
    API.put(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, payload).then((r) => r.data),
  toggleTask: (projectId, taskId) =>
    API.put(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/toggle`).then((r) => r.data),
  deleteTask: (projectId, taskId) =>
    API.delete(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`).then((r) => r.data),
  syncTaskToGoogle: (projectId, taskId) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/sync-task`).then((r) => r.data),

  logPayment: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/payments`, payload).then((r) => r.data),
  deletePayment: (projectId, txId) =>
    API.delete(`/projects/${encodeURIComponent(projectId)}/payments/${encodeURIComponent(txId)}`).then((r) => r.data),

  addMilestone: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/milestones`, payload).then((r) => r.data),
  updateMilestone: (projectId, milestoneId, payload) =>
    API.put(`/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`, payload).then((r) => r.data),
  deleteMilestone: (projectId, milestoneId) =>
    API.delete(`/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`).then((r) => r.data),

  bulkImport: (projectId, payload) =>
    API.post(`/projects/${encodeURIComponent(projectId)}/bulk-import`, payload).then((r) => r.data),
};

export default projectsApi;
