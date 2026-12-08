import { addDays, formatDate, nextId, today } from './project.js'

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
const nonNegative = (value, label) => {
  const number = value === '' || value === null || value === undefined ? NaN : Number(value)
  if (!Number.isFinite(number) || number < 0) throw new Error(`${label} must be zero or more.`)
  return number
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const PROPOSAL_RESPONSE_DAYS = 14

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

// The client must answer a proposal by its response deadline (case study). Dates are YYYY-MM-DD strings.
export function prepareProposal(db, requestId, values, onDate = today()) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (request.status !== 'Submitted') throw new Error('Only submitted requests can receive a proposal.')
  if (!values.dueDate || !values.deliverables?.trim() || !values.terms?.trim()) throw new Error('Complete all proposal fields.')
  const responseDeadline = values.responseDeadline || addDays(onDate, PROPOSAL_RESPONSE_DAYS)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(responseDeadline) || responseDeadline < onDate) throw new Error('The client response deadline cannot be in the past.')
  const proposal = { cost: positive(values.cost, 'Proposal cost'), dueDate: values.dueDate, deliverables: values.deliverables.trim(), terms: values.terms.trim(), sentOn: onDate, responseDeadline }
  return { ...db, requests: replace(db.requests, requestId, { proposal, status: 'Proposal Sent' }) }
}

export const proposalExpired = (request, onDate = today()) =>
  request.status === 'Proposal Sent' && Boolean(request.proposal?.responseDeadline) && request.proposal.responseDeadline < onDate

// Cancels every proposal that is still awaiting the client after its deadline. Other statuses are never changed.
// Returns the same object when nothing expires, so it is safe to run on every load and on a timer.
export function expireProposals(db, onDate = today()) {
  if (!db.requests.some(request => proposalExpired(request, onDate))) return db
  return {
    ...db,
    requests: db.requests.map(request => proposalExpired(request, onDate)
      ? { ...request, status: 'Cancelled', cancelledOn: onDate, cancellationReason: `Approval deadline expired on ${formatDate(request.proposal.responseDeadline)}; cancelled automatically` }
      : request),
  }
}

export function decideProposal(db, requestId, approved, onDate = today()) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (proposalExpired(request, onDate)) throw new Error('The approval deadline has passed, so this proposal can no longer be answered.')
  if (request.status !== 'Proposal Sent') throw new Error('This proposal is not awaiting a client decision.')
  return { ...db, requests: replace(db.requests, requestId, approved ? { status: 'Approved', decidedOn: onDate } : { status: 'Cancelled', cancelledOn: onDate, cancellationReason: 'Proposal rejected by the client' }) }
}

export function recordInitialPayment(db, requestId, amount) {
  const request = requireRecord(db.requests, requestId, 'Request')
  if (request.status === 'Cancelled') throw new Error('This request was cancelled, so no payment can be recorded.')
  if (request.status !== 'Approved') throw new Error('The client must approve the proposal first.')
  const value = positive(amount, 'Initial payment')
  if (value > request.proposal.cost) throw new Error('Initial payment cannot exceed the approved cost.')
  const payment = { id: nextId(db.finance, 'F'), requestId, projectId: null, type: 'Initial Payment', description: `Initial payment for ${request.title}`, amount: value, date: today(), status: 'Recorded' }
  return { ...db, requests: replace(db.requests, requestId, { initialPayment: value, status: 'Payment Recorded' }), finance: [payment, ...db.finance] }
}

export function confirmProject(db, requestId, managerId) {
  const request = requireRecord(db.requests, requestId, 'Request')
  requireRecord(db.employees, managerId, 'Project manager')
  if (request.status === 'Cancelled') throw new Error('This request was cancelled and cannot be confirmed.')
  if (request.status !== 'Payment Recorded' || !request.initialPayment) throw new Error('An approved proposal and initial payment are required.')
  const number = Math.max(0, ...db.projects.map(project => Number(project.code?.split('-')[1]) || 0)) + 1
  const project = {
    id: nextId(db.projects, 'P'), code: `NOVA-${String(number).padStart(3, '0')}`,
    requestId, clientId: request.clientId, managerId, name: request.title,
    description: request.proposal.deliverables, startDate: today(), dueDate: request.proposal.dueDate,
    budget: request.proposal.cost, spent: 0, status: 'Active', openIssues: 0, clientAccepted: false,
  }
  // The initial payment recorded against the request now belongs to the confirmed project.
  const finance = db.finance.map(record => record.requestId === requestId && !record.projectId ? { ...record, projectId: project.id } : record)
  return { ...db, projects: [project, ...db.projects], finance, requests: replace(db.requests, requestId, { status: 'Confirmed', projectId: project.id }) }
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
  const estimatedCost = nonNegative(values.estimatedCost, 'Additional cost')
  // Decision table 3.2.2: extra payment needs the client's approval (R3); a no-cost change is decided by the Project Manager (R2).
  const status = estimatedCost > 0 ? 'Awaiting Client' : 'Awaiting PM Approval'
  return { ...db, changes: replace(db.changes, changeId, { estimatedCost, additionalDays: days, resources, status }) }
}

export function decideChange(db, changeId, approved) {
  const change = requireRecord(db.changes, changeId, 'Change request')
  if (change.status !== 'Awaiting Client') throw new Error('This change is not awaiting a client decision.')
  const decided = { ...db, changes: replace(db.changes, changeId, { status: approved ? 'Approved' : 'Rejected', decidedBy: 'Client' }) }
  return approved ? applyApprovedChange(decided, change) : decided
}

// An approved change adds its cost to the project's approved cost and its extra days to the target date.
function applyApprovedChange(db, change) {
  const project = db.projects.find(item => item.id === change.projectId)
  if (!project) return db
  const days = Number(change.additionalDays) || 0
  return {
    ...db,
    projects: replace(db.projects, project.id, { budget: Number(project.budget) + (Number(change.estimatedCost) || 0), dueDate: days ? addDays(project.dueDate, days) : project.dueDate }),
    changes: replace(db.changes, change.id, { appliedToProject: true }),
  }
}

export function authoriseNoCostChange(db, changeId, approved) {
  const change = requireRecord(db.changes, changeId, 'Change request')
  if (Number(change.estimatedCost) > 0) throw new Error('Changes that need extra payment must be approved by the client.')
  if (change.status !== 'Awaiting PM Approval') throw new Error('This change is not awaiting a Project Manager decision.')
  const decided = { ...db, changes: replace(db.changes, changeId, { status: approved ? 'Approved' : 'Rejected', decidedBy: 'Project Manager (no extra payment)' }) }
  return approved ? applyApprovedChange(decided, change) : decided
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

// Agreement terms (rate and service charge) are optional here so that suppliers saved before they existed still load.
// The registration form asks for them, and rate-based payments need them.
export function registerSupplier(db, values) {
  if (!values.name?.trim() || !values.category?.trim() || !values.contact?.trim() || !values.email?.trim()) throw new Error('Complete all supplier fields.')
  if (!EMAIL.test(values.email.trim())) throw new Error('Enter a valid email address.')
  const hasRate = values.rateAmount !== undefined && values.rateAmount !== ''
  const terms = hasRate ? {
    serviceDescription: values.serviceDescription?.trim() || '',
    rateAmount: positive(values.rateAmount, 'Agreed rate'),
    rateUnit: values.rateUnit?.trim() || 'unit',
    serviceChargeRate: chargeRate(values.serviceChargeRate),
  } : { serviceDescription: values.serviceDescription?.trim() || '', rateAmount: null, rateUnit: '', serviceChargeRate: 0 }
  const supplier = { id: nextId(db.suppliers, 'S'), name: values.name.trim(), category: values.category.trim(), contact: values.contact.trim(), email: values.email.trim(), ...terms, submittedBy: values.submittedBy || null, status: 'Pending Approval' }
  return { ...db, suppliers: [supplier, ...db.suppliers] }
}

function chargeRate(value) {
  const rate = nonNegative(value ?? 0, 'Service charge')
  if (rate > 100) throw new Error('Service charge must be between 0% and 100%.')
  return rate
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
  const base = { id: nextId(db.supplierPayments, 'SP'), supplierId: values.supplierId, month: values.month, date: today(), description: values.description.trim() }
  const hasQuantity = values.quantity !== undefined && values.quantity !== ''
  if (supplier.rateAmount) {
    // The amount comes from the agreed rate, never typed in.
    if (!hasQuantity) throw new Error('Enter the approved quantity; the amount is calculated from the agreed rate.')
    const quantity = positive(values.quantity, 'Quantity')
    return { ...db, supplierPayments: [{ ...base, quantity, unitRate: supplier.rateAmount, amount: round2(quantity * supplier.rateAmount) }, ...db.supplierPayments] }
  }
  if (hasQuantity) throw new Error('This supplier has no agreed rate, so enter the amount instead of a quantity.')
  // Suppliers without an agreed rate (records saved before rates existed): the amount is entered directly.
  return { ...db, supplierPayments: [{ ...base, amount: positive(values.amount, 'Payment amount') }, ...db.supplierPayments] }
}

const round2 = value => Math.round(value * 100) / 100

// Amount payable = approved services (quantity x agreed rate) + the service charge in the supplier's agreement.
export const supplierStatement = (db, supplierId, month) => {
  const supplier = db.suppliers.find(item => item.id === supplierId)
  const items = db.supplierPayments.filter(payment => payment.supplierId === supplierId && payment.month === month)
  const subtotal = round2(items.reduce((sum, payment) => sum + Number(payment.amount), 0))
  const serviceChargeRate = Number(supplier?.serviceChargeRate) || 0
  const serviceCharge = round2(subtotal * serviceChargeRate / 100)
  return { items, subtotal, serviceChargeRate, serviceCharge, total: round2(subtotal + serviceCharge) }
}

// Clients: registration (self-service demonstration) and records added by staff share the same checks.
export function registerClient(db, values, source = 'Self-registered') {
  const name = values.name?.trim(), contact = values.contact?.trim(), email = values.email?.trim(), phone = values.phone?.trim()
  if (!name || !contact || !email || !phone) throw new Error('Complete the company, contact person, email and phone fields.')
  if (!EMAIL.test(email)) throw new Error('Enter a valid email address.')
  if (db.clients.some(client => client.email?.toLowerCase() === email.toLowerCase())) throw new Error('A client with this email address is already registered.')
  const client = { id: nextId(db.clients, 'C'), name, industry: values.industry?.trim() || 'Not specified', contact, email, phone, status: 'Active', source, registeredOn: today() }
  return { ...db, clients: [client, ...db.clients] }
}

// Meetings: scheduled by the Project Manager or requested by the client for one of its projects.
export function scheduleMeeting(db, values, organiser, onDate = today()) {
  requireRecord(db.projects, values.projectId, 'Project')
  if (!values.title?.trim()) throw new Error('Enter a meeting title.')
  if (!values.date || !values.time) throw new Error('Choose a meeting date and time.')
  if (values.date < onDate) throw new Error('A meeting cannot be scheduled in the past.')
  if (!values.attendees?.trim()) throw new Error('List the meeting participants.')
  if (!values.agenda?.trim()) throw new Error('Enter the meeting agenda.')
  const meeting = { id: nextId(db.meetings, 'MT'), title: values.title.trim(), projectId: values.projectId, date: values.date, time: values.time, attendees: values.attendees.trim(), agenda: values.agenda.trim(), outcomes: '', organiser: organiser || 'Project Manager', status: 'Scheduled' }
  return { ...db, meetings: [meeting, ...db.meetings] }
}

export function recordMeetingOutcome(db, meetingId, outcomes) {
  requireRecord(db.meetings, meetingId, 'Meeting')
  if (!outcomes?.trim()) throw new Error('Enter the meeting outcomes or minutes.')
  return { ...db, meetings: replace(db.meetings, meetingId, { outcomes: outcomes.trim(), status: 'Held' }) }
}
