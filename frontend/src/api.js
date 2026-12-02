async function req(url, opts = {}) {
  const { body, ...rest } = opts
  const r = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...rest,
    ...(body != null ? { body: JSON.stringify(body) } : {}),
  })
  if (r.status === 204) return null
  const text = await r.text()
  if (!text) return null
  return JSON.parse(text)
}

export const api = {
  expenses: {
    list:   ()         => req('/api/expenses'),
    create: body       => req('/api/expenses', { method: 'POST', body }),
    update: (id, body) => req(`/api/expenses/${id}`, { method: 'PUT', body }),
    delete: id         => req(`/api/expenses/${id}`, { method: 'DELETE' }),
    submit: id         => req(`/api/expenses/${id}/submit`, { method: 'POST' }),
  },
  policies: {
    list:   ()         => req('/api/policies'),
    update: (id, body) => req(`/api/policies/${id}`, { method: 'PUT', body }),
  },
  approvals: {
    list:    ()               => req('/api/approvals'),
    approve: (id, comment)    => req(`/api/approvals/${id}/approve`, { method: 'POST', body: { comment } }),
    reject:  (id, reason)     => req(`/api/approvals/${id}/reject`,  { method: 'POST', body: { reason } }),
  },
  reimbursements: {
    list: () => req('/api/reimbursements'),
  },
}
