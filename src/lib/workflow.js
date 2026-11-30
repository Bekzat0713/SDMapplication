import { nextId, today } from './project.js'

const requireRecord = (items, id, label) => {
  const record = items.find(item => item.id === id)
  if (!record) throw new Error(`${label} was not found.`)
  return record
}
const replace = (items, id, changes) => items.map(item => item.id === id ? { ...item, ...changes } : item)
const positive = (value, label) => {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${label} must be greater than zero.`)
  return number
}

export function submitRequest(db, clientId, values) {
  requireRecord(db.clients, clientId, 'Client')
  if (!values.title?.trim() || !values.requirements?.trim() || !values.expectedDate) throw new Error('Complete all request fields.')
  const request = {
    id: nextId(db.requests, 'R'), clientId, title: values.title.trim(),
    requirements: values.requirements.trim(), estimatedBudget: positive(values.estimatedBudget, 'Estimated budget'),
    expectedDate: values.expectedDate, status: 'Submitted', proposal: null, initialPayment: 0, projectId: null,
  }
  return { ...db, requests: [request, ...db.requests] }
}

export function prepareProposal(db, requestId, values) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (request.status !== 'Submitted') throw new Error('Only submitted requests can receive a proposal.')
  if (!values.dueDate || !values.deliverables?.trim() || !values.terms?.trim()) throw new Error('Complete all proposal fields.')
  const proposal = { cost: positive(values.cost, 'Proposal cost'), dueDate: values.dueDate, deliverables: values.deliverables.trim(), terms: values.terms.trim() }
  return { ...db, requests: replace(db.requests, requestId, { proposal, status: 'Proposal Sent' }) }
}

export function decideProposal(db, requestId, approved) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (request.status !== 'Proposal Sent') throw new Error('This proposal is not awaiting a client decision.')
  return { ...db, requests: replace(db.requests, requestId, { status: approved ? 'Approved' : 'Cancelled' }) }
}

export function recordInitialPayment(db, requestId, amount) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (request.status !== 'Approved') throw new Error('The client must approve the proposal first.')
  const value = positive(amount, 'Initial payment')
  if (value > request.proposal.cost) throw new Error('Initial payment cannot exceed the approved cost.')
  const payment = { id: nextId(db.finance, 'F'), requestId, projectId: null, type: 'Initial Payment', description: `Initial payment for ${request.title}`, amount: value, date: today(), status: 'Recorded' }
  return { ...db, requests: replace(db.requests, requestId, { initialPayment: value, status: 'Payment Recorded' }), finance: [payment, ...db.finance] }
}

export function confirmProject(db, requestId, managerId) {
  const request = requireRecord(db.requests, requestId, 'Request')
  requireRecord(db.employees, managerId, 'Project manager')
  if (request.status !== 'Payment Recorded' || !request.initialPayment) throw new Error('An approved proposal and initial payment are required.')
  const number = Math.max(0, ...db.projects.map(project => Number(project.code?.split('-')[1]) || 0)) + 1
  const project = {
    id: nextId(db.projects, 'P'), code: `NOVA-${String(number).padStart(3, '0')}`,
    requestId, clientId: request.clientId, managerId, name: request.title,
    description: request.proposal.deliverables, startDate: today(), dueDate: request.proposal.dueDate,
    budget: request.proposal.cost, spent: 0, status: 'Active', openIssues: 0, clientAccepted: false,
  }
  return { ...db, projects: [project, ...db.projects], requests: replace(db.requests, requestId, { status: 'Confirmed', projectId: project.id }) }
}

export function addTask(db, values) {
  requireRecord(db.projects, values.projectId, 'Project')
  requireRecord(db.employees, values.assigneeId, 'Employee')
  if (!values.title?.trim() || !values.dueDate) throw new Error('Complete the task title and due date.')
  const task = { id: nextId(db.tasks, 'T'), projectId: values.projectId, title: values.title.trim(), assigneeId: values.assigneeId, dueDate: values.dueDate, priority: values.priority || 'Medium', status: 'To Do' }
  return { ...db, tasks: [task, ...db.tasks] }
}

export function updateTask(db, taskId, status) {
  requireRecord(db.tasks, taskId, 'Task')
  if (!['To Do', 'In Progress', 'Done'].includes(status)) throw new Error('Choose a valid task status.')
  return { ...db, tasks: replace(db.tasks, taskId, { status }) }
}

export function submitChange(db, projectId, title, description, requestedBy) {
  requireRecord(db.projects, projectId, 'Project')
  if (!title?.trim() || !description?.trim()) throw new Error('Describe the requested change.')
  const change = { id: nextId(db.changes, 'CR'), projectId, title: title.trim(), description: description.trim(), requestedBy, date: today(), estimatedCost: 0, additionalDays: 0, resources: 0, status: 'Pending Evaluation' }
  return { ...db, changes: [change, ...db.changes] }
}

export function evaluateChange(db, changeId, values) {
  const change = requireRecord(db.changes, changeId, 'Change request')
  if (change.status !== 'Pending Evaluation') throw new Error('This change has already been evaluated.')
  const days = Number(values.additionalDays)
  const resources = Number(values.resources)
  if (!Number.isInteger(days) || days < 0 || !Number.isInteger(resources) || resources < 1) throw new Error('Enter valid time and resource estimates.')
  return { ...db, changes: replace(db.changes, changeId, { estimatedCost: positive(values.estimatedCost, 'Estimated cost'), additionalDays: days, resources, status: 'Awaiting Client' }) }
}

export function decideChange(db, changeId, approved) {
  const change = requireRecord(db.changes, changeId, 'Change request')
  if (change.status !== 'Awaiting Client') throw new Error('This change is not awaiting a client decision.')
  return { ...db, changes: replace(db.changes, changeId, { status: approved ? 'Approved' : 'Rejected' }) }
}

export function completeProject(db, projectId) {
  const project = requireRecord(db.projects, projectId, 'Project')
  const tasks = db.tasks.filter(task => task.projectId === projectId)
  const milestones = db.milestones.filter(item => item.projectId === projectId)
  if (!tasks.length || tasks.some(task => task.status !== 'Done') || milestones.some(item => !item.completed) || project.openIssues > 0) throw new Error('Complete all tasks and milestones and resolve open issues first.')
  if (project.status !== 'Active') throw new Error('Only active projects can be completed.')
  return { ...db, projects: replace(db.projects, projectId, { status: 'Completed' }) }
}

export function resolveIssue(db, projectId) {
  const project = requireRecord(db.projects, projectId, 'Project')
  if (!project.openIssues) throw new Error('There are no open issues to resolve.')
  const logged = db.issues?.find(item => item.projectId === projectId && item.status === 'Open')
  return {
    ...db,
    projects: replace(db.projects, projectId, { openIssues: Number(project.openIssues) - 1 }),
    issues: (db.issues || []).map(item => item.id === logged?.id ? { ...item, status: 'Resolved' } : item),
  }
}

export function acceptProject(db, projectId, rating, comment) {
  const project = requireRecord(db.projects, projectId, 'Project')
  if (project.status !== 'Completed' || project.clientAccepted) throw new Error('This project is not awaiting acceptance.')
  const score = Number(rating)
  if (!Number.isInteger(score) || score < 1 || score > 5 || !comment?.trim()) throw new Error('Select a rating and enter feedback.')
  const feedback = { id: nextId(db.feedback, 'FB'), projectId, clientId: project.clientId, rating: score, comment: comment.trim(), date: today() }
  return { ...db, projects: replace(db.projects, projectId, { clientAccepted: true }), feedback: [feedback, ...db.feedback] }
}

export function registerSupplier(db, values) {
  if (!values.name?.trim() || !values.category?.trim() || !values.contact?.trim() || !values.email?.trim()) throw new Error('Complete all supplier fields.')
  const supplier = { id: nextId(db.suppliers, 'S'), name: values.name.trim(), category: values.category.trim(), contact: values.contact.trim(), email: values.email.trim(), submittedBy: values.submittedBy || null, status: 'Pending Approval' }
  return { ...db, suppliers: [supplier, ...db.suppliers] }
}

export function approveSupplier(db, supplierId) {
  const supplier = requireRecord(db.suppliers, supplierId, 'Supplier')
  if (supplier.status !== 'Pending Approval') throw new Error('This supplier is already approved.')
  return { ...db, suppliers: replace(db.suppliers, supplierId, { status: 'Approved' }) }
}

export function recordSupplierPayment(db, values) {
  const supplier = requireRecord(db.suppliers, values.supplierId, 'Supplier')
  if (supplier.status !== 'Approved') throw new Error('Approve the supplier before recording a payment.')
  if (!/^\d{4}-\d{2}$/.test(values.month) || !values.description?.trim()) throw new Error('Enter a statement month and description.')
  const payment = { id: nextId(db.supplierPayments, 'SP'), supplierId: values.supplierId, month: values.month, date: today(), description: values.description.trim(), amount: positive(values.amount, 'Payment amount') }
  return { ...db, supplierPayments: [payment, ...db.supplierPayments] }
}

export const supplierStatement = (db, supplierId, month) => {
  const items = db.supplierPayments.filter(payment => payment.supplierId === supplierId && payment.month === month)
  return { items, total: items.reduce((sum, payment) => sum + Number(payment.amount), 0) }
}
