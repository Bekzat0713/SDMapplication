// Tests for the December 2026 enhancements (run with: npm test). Dates are fixed so that results do not depend on the day the tests run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { seedData } from '../src/data/seed.js'
import { canOpen, isManager, navigation, seesRequests } from '../src/lib/access.js'
import { projectBalances } from '../src/lib/finance.js'
import { migrateData } from '../src/lib/storage.js'
import {
  acceptProject, addTask, approveSupplier, authoriseNoCostChange, completeProject, confirmProject, decideChange, decideProposal,
  evaluateChange, expireProposals, prepareProposal, recordInitialPayment, recordMeetingOutcome, recordSupplierPayment,
  registerClient, registerSupplier, scheduleMeeting, submitChange, submitRequest, supplierStatement, updateTask,
} from '../src/lib/workflow.js'

const SENT = '2027-01-10'
const DEADLINE = '2027-01-20'
const proposalValues = { cost: 40000, dueDate: '2027-06-30', deliverables: 'Portal', terms: 'Initial payment required', responseDeadline: DEADLINE }
const request = { title: 'Staff Portal', requirements: 'Leave and claims portal', estimatedBudget: 40000, expectedDate: '2027-06-30' }
const sentProposal = () => {
  let db = submitRequest(seedData(), 'C-101', request)
  const id = db.requests[0].id
  db = prepareProposal(db, id, proposalValues, SENT)
  return { db, id }
}
const status = (db, id) => db.requests.find(item => item.id === id).status

// Feature 1: automatic proposal cancellation
test('EN-01 pending proposal is cancelled automatically once its response deadline has passed', () => {
  const { db, id } = sentProposal()
  assert.equal(status(expireProposals(db, DEADLINE), id), 'Proposal Sent', 'still open on the deadline day')
  const after = expireProposals(db, '2027-01-21')
  const cancelled = after.requests.find(item => item.id === id)
  assert.equal(cancelled.status, 'Cancelled')
  assert.equal(cancelled.cancelledOn, '2027-01-21')
  assert.match(cancelled.cancellationReason, /deadline expired.*cancelled automatically/i)
})

test('EN-02 approved proposal that reaches the deadline stays Approved; other records are not changed', () => {
  const { db: start, id } = sentProposal()
  const approved = decideProposal(start, id, true, '2027-01-15')
  const later = expireProposals(approved, '2027-02-01')
  assert.equal(status(later, id), 'Approved')
  const paid = recordInitialPayment(approved, id, 10000)
  assert.equal(status(expireProposals(paid, '2027-02-01'), id), 'Payment Recorded')
  const unchanged = expireProposals(seedData(), '2000-01-01')
  assert.ok(unchanged.requests.every(item => item.status !== 'Cancelled'), 'nothing expires before any deadline')
})

test('EN-03 cancelled proposal cannot be approved, paid or confirmed', () => {
  const { db: start, id } = sentProposal()
  assert.throws(() => decideProposal(start, id, true, '2027-01-21'), /deadline has passed/)
  const db = expireProposals(start, '2027-01-21')
  assert.throws(() => recordInitialPayment(db, id, 1000), /cancelled, so no payment/)
  assert.throws(() => confirmProject(db, id, 'E-101'), /cancelled and cannot be confirmed/)
})

test('EN-04 proposal deadline defaults to 14 days and cannot be set in the past', () => {
  let db = submitRequest(seedData(), 'C-101', request)
  const id = db.requests[0].id
  const { responseDeadline, ...withoutDeadline } = proposalValues
  assert.equal(prepareProposal(db, id, withoutDeadline, SENT).requests[0].proposal.responseDeadline, '2027-01-24')
  assert.throws(() => prepareProposal(db, id, { ...proposalValues, responseDeadline: '2027-01-09' }, SENT), /cannot be in the past/)
})

test('EN-05 seed data: only the overdue demonstration proposal is cancelled when the app starts', () => {
  const db = expireProposals(seedData())
  assert.equal(status(db, 'R-104'), 'Cancelled')
  assert.equal(status(db, 'R-102'), 'Proposal Sent')
  assert.equal(status(db, 'R-103'), 'Approved')
})

// Feature 2: Rule R2, change requests with and without extra cost
test('EN-06 zero-cost change is approved by the Project Manager without client approval', () => {
  let db = submitChange(seedData(), 'P-101', 'Rename report column', 'Wording change only', 'Olivia Tan')
  const id = db.changes[0].id
  db = evaluateChange(db, id, { estimatedCost: 0, additionalDays: 0, resources: 1 })
  assert.equal(db.changes[0].status, 'Awaiting PM Approval')
  assert.throws(() => decideChange(db, id, true), /not awaiting a client decision/)
  const approved = authoriseNoCostChange(db, id, true)
  assert.equal(approved.changes[0].status, 'Approved')
  assert.match(approved.changes[0].decidedBy, /Project Manager/)
  assert.equal(authoriseNoCostChange(db, id, false).changes[0].status, 'Rejected')
})

test('EN-07 change with extra cost requires the client decision', () => {
  let db = submitChange(seedData(), 'P-101', 'Add export', 'CSV export', 'Olivia Tan')
  const id = db.changes[0].id
  db = evaluateChange(db, id, { estimatedCost: 3000, additionalDays: 2, resources: 1 })
  assert.equal(db.changes[0].status, 'Awaiting Client')
  assert.throws(() => authoriseNoCostChange(db, id, true), /must be approved by the client/)
  assert.equal(decideChange(db, id, true).changes[0].decidedBy, 'Client')
  assert.throws(() => evaluateChange(submitChange(seedData(), 'P-101', 'X', 'Y', 'Z'), 'CR-104', { estimatedCost: -5, additionalDays: 0, resources: 1 }), /zero or more/)
})

// Feature 3: client registration
const newClient = { name: 'Bluewave Clinics', contact: 'Hana Yusof', email: 'hana@bluewave.example', phone: '+60 3 5555 0101' }
test('EN-08 valid client registration creates an Active client record', () => {
  const db = registerClient(seedData(), newClient)
  assert.equal(db.clients.length, 6)
  assert.deepEqual([db.clients[0].id, db.clients[0].name, db.clients[0].status, db.clients[0].source], ['C-106', 'Bluewave Clinics', 'Active', 'Self-registered'])
})

test('EN-09 duplicate email, invalid email and missing fields are rejected', () => {
  const db = registerClient(seedData(), newClient)
  assert.throws(() => registerClient(db, { ...newClient, name: 'Other', email: 'HANA@bluewave.example' }), /already registered/)
  assert.throws(() => registerClient(seedData(), { ...newClient, email: 'olivia@meridian.example' }), /already registered/)
  assert.throws(() => registerClient(seedData(), { ...newClient, email: 'not-an-email' }), /valid email/)
  assert.throws(() => registerClient(seedData(), { ...newClient, phone: ' ' }), /Complete the company/)
})

// Feature 4: meetings
const meeting = { title: 'Scope review', projectId: 'P-101', date: '2027-01-12', time: '10:00', attendees: 'Olivia Tan, Sarah Mitchell', agenda: 'Review intake form scope' }
test('EN-10 client schedules a meeting and it is saved with agenda and organiser', () => {
  const db = scheduleMeeting(seedData(), meeting, 'Client (Olivia Tan)', '2027-01-10')
  assert.deepEqual([db.meetings[0].id, db.meetings[0].agenda, db.meetings[0].organiser, db.meetings[0].status], ['MT-104', 'Review intake form scope', 'Client (Olivia Tan)', 'Scheduled'])
})

test('EN-11 meeting without an agenda, participants or with a past date is rejected', () => {
  assert.throws(() => scheduleMeeting(seedData(), { ...meeting, agenda: '  ' }, 'Client', '2027-01-10'), /agenda/)
  assert.throws(() => scheduleMeeting(seedData(), { ...meeting, attendees: '' }, 'Client', '2027-01-10'), /participants/)
  assert.throws(() => scheduleMeeting(seedData(), meeting, 'Client', '2027-01-13'), /in the past/)
})

test('EN-12 meeting outcomes are recorded and the meeting is marked Held', () => {
  const db = recordMeetingOutcome(seedData(), 'MT-101', 'Scope agreed; two defects to fix')
  assert.deepEqual([db.meetings[0].outcomes, db.meetings[0].status], ['Scope agreed; two defects to fix', 'Held'])
  assert.throws(() => recordMeetingOutcome(seedData(), 'MT-101', ''), /outcomes/)
})

// Feature 5: supplier pricing and service charges
test('EN-13 supplier agreed rate and service charge are saved', () => {
  const db = registerSupplier(seedData(), { name: 'Rapid QA', category: 'Testing', contact: 'Ann', email: 'ann@rapidqa.example', serviceDescription: 'Manual testing', rateAmount: '95', rateUnit: 'hour', serviceChargeRate: '2.5' })
  assert.deepEqual([db.suppliers[0].rateAmount, db.suppliers[0].rateUnit, db.suppliers[0].serviceChargeRate, db.suppliers[0].status], [95, 'hour', 2.5, 'Pending Approval'])
  assert.throws(() => registerSupplier(seedData(), { name: 'X', category: 'Y', contact: 'Z', email: 'z@x.example', rateAmount: 10, serviceChargeRate: 150 }), /between 0% and 100%/)
})

test('EN-14 monthly statement adds the agreed service charge to approved services', () => {
  const sample = seedData()
  const month = sample.supplierPayments[0].month
  const statement = supplierStatement(sample, 'S-101', month)
  assert.deepEqual([statement.subtotal, statement.serviceChargeRate, statement.serviceCharge, statement.total], [5000, 5, 250, 5250])
  const db = recordSupplierPayment(sample, { supplierId: 'S-101', month, quantity: '2', description: 'Load-test servers' })
  assert.deepEqual([db.supplierPayments[0].amount, db.supplierPayments[0].unitRate], [2800, 1400])
  assert.equal(supplierStatement(db, 'S-101', month).total, 8190)
  assert.throws(() => recordSupplierPayment(sample, { supplierId: 'S-101', month, amount: 999, description: 'Typed amount' }), /approved quantity/)
})

test('EN-15 a supplier without agreed terms keeps the old behaviour (no service charge)', () => {
  let db = approveSupplier(registerSupplier(seedData(), { name: 'Legacy', category: 'Testing', contact: 'Ann', email: 'ann@legacy.example' }), 'S-104')
  db = recordSupplierPayment(db, { supplierId: 'S-104', month: '2027-03', amount: 500, description: 'March' })
  assert.deepEqual(supplierStatement(db, 'S-104', '2027-03'), { items: db.supplierPayments.slice(0, 1), subtotal: 500, serviceChargeRate: 0, serviceCharge: 0, total: 500 })
})

// Feature 6: Management role
test('EN-16 Management role opens its dashboard, projects and reports only, without management of records', () => {
  const pages = navigation.filter(item => canOpen('Management', item.id)).map(item => item.id)
  assert.deepEqual(pages, ['dashboard', 'projects', 'reports'])
  assert.equal(isManager('Management'), false)
})

test('EN-17 Administrator keeps access to every page and its management permissions', () => {
  assert.ok(navigation.every(item => canOpen('Administrator', item.id)))
  assert.equal(isManager('Administrator'), true)
})

// Data integrity
test('EN-18 data saved by the previous version keeps its NOVA projects and gains the new fields safely', () => {
  const old = seedData()
  old.requests = old.requests.slice(0, 3).map(item => item.proposal ? { ...item, proposal: { cost: item.proposal.cost, dueDate: item.proposal.dueDate, deliverables: item.proposal.deliverables, terms: item.proposal.terms } } : item)
  old.suppliers = old.suppliers.map(({ serviceDescription, rateAmount, rateUnit, serviceChargeRate, ...rest }) => rest).concat({ id: 'S-104', name: 'User supplier', category: 'Testing', contact: 'Ann', email: 'ann@user.example', status: 'Approved' })
  old.meetings = old.meetings.map(({ agenda, outcomes, organiser, status: _, ...rest }) => rest)
  old.projects = [{ ...old.projects[0], id: 'P-107', code: 'NOVA-007', name: 'User-created project' }, ...old.projects]
  const db = expireProposals(migrateData(JSON.parse(JSON.stringify(old)), seedData(), '2027-01-10'), '2027-01-10')
  assert.ok(db.projects.some(item => item.code === 'NOVA-007'), 'user project kept')
  assert.equal(new Set(db.projects.map(item => item.id)).size, db.projects.length, 'no duplicate projects')
  assert.equal(db.requests.find(item => item.id === 'R-102').status, 'Proposal Sent', 'old open proposal is not cancelled on upgrade')
  assert.equal(db.requests.find(item => item.id === 'R-102').proposal.responseDeadline, '2027-01-24')
  assert.equal(db.suppliers.find(item => item.id === 'S-101').rateAmount, 1400)
  assert.equal(db.suppliers.find(item => item.id === 'S-104').rateAmount, null)
  assert.equal(db.meetings[0].agenda, '')
  assert.equal(migrateData(null).projects.length, 6, 'no saved data: sample data is used')
})

test('EN-19 full lifecycle with the new rules, reflected in the Management figures', () => {
  let db = submitRequest(seedData(), 'C-101', request)
  const id = db.requests[0].id
  db = prepareProposal(db, id, proposalValues, SENT)
  db = expireProposals(db, '2027-01-15')
  db = decideProposal(db, id, true, '2027-01-15')
  db = recordInitialPayment(db, id, 12000)
  db = confirmProject(db, id, 'E-101')
  const project = db.projects[0]
  assert.equal(project.code, 'NOVA-007')
  db = submitChange(db, project.id, 'Label change', 'No extra work', 'Olivia Tan')
  db = authoriseNoCostChange(evaluateChange(db, db.changes[0].id, { estimatedCost: 0, additionalDays: 0, resources: 1 }), db.changes[0].id, true)
  db = submitChange(db, project.id, 'Add export', 'CSV export', 'Olivia Tan')
  db = decideChange(evaluateChange(db, db.changes[0].id, { estimatedCost: 3000, additionalDays: 2, resources: 1 }), db.changes[0].id, true)
  assert.deepEqual(db.changes.slice(0, 2).map(item => item.status), ['Approved', 'Approved'])
  db = addTask(db, { projectId: project.id, title: 'Build portal', assigneeId: 'E-102', dueDate: '2027-03-01', priority: 'Medium' })
  db = updateTask(db, db.tasks[0].id, 'Done')
  db = acceptProject(completeProject(db, project.id), project.id, 5, 'Accepted')
  const [balance] = projectBalances(db, [db.projects[0]])
  // Approved cost 40,000 + approved change 3,000; initial payment 12,000 received.
  assert.deepEqual([balance.budget, balance.paid, balance.balance], [43000, 12000, 31000])
})

test('EN-20 role access matrix: every role opens only its pages; commercial requests are hidden from Supplier and Software Engineer', () => {
  const pages = role => navigation.filter(item => canOpen(role, item.id)).map(item => item.id).join(',')
  assert.deepEqual({
    Client: pages('Client'), 'Software Engineer': pages('Software Engineer'), 'Finance Officer': pages('Finance Officer'), Supplier: pages('Supplier'),
  }, {
    Client: 'dashboard,projects,tasks,changes,meetings,reports',
    'Software Engineer': 'dashboard,projects,tasks,meetings',
    'Finance Officer': 'dashboard,projects,finance,reports',
    Supplier: 'dashboard,projects,suppliers,meetings',
  })
  assert.deepEqual(['Administrator', 'Project Manager', 'Client', 'Finance Officer', 'Management', 'Supplier', 'Software Engineer'].map(seesRequests), [true, true, true, true, true, false, false])
})
