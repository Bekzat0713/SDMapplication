// Regression tests for the financial definitions shared by Finance, Reports and the Management dashboard (run with: npm test).
import test from 'node:test'
import assert from 'node:assert/strict'
import { seedData } from '../src/data/seed.js'
import { financeSummary, projectBalances, projectFinance, supplierPayables } from '../src/lib/finance.js'
import { addDays } from '../src/lib/project.js'
import {
  authoriseNoCostChange, confirmProject, decideChange, decideProposal, evaluateChange, prepareProposal,
  recordInitialPayment, submitChange, submitRequest,
} from '../src/lib/workflow.js'

const project = (db, id) => db.projects.find(item => item.id === id)
const finalPayment = (db, projectId, amount) => ({ ...db, finance: [{ id: `F-${900 + db.finance.length}`, projectId, type: 'Final Payment', description: 'Final payment', amount, date: '2027-01-10', status: 'Recorded' }, ...db.finance] })

test('FN-01 an invoice marked Paid counts as received; a pending invoice stays outstanding', () => {
  const db = seedData()
  assert.deepEqual(projectFinance(db, project(db, 'P-101')), { paid: 42000, pendingInvoices: 0, expenses: 0, balance: 143000 })
  assert.deepEqual(projectFinance(db, project(db, 'P-102')), { paid: 0, pendingInvoices: 68000, expenses: 0, balance: 240000 })
})

test('FN-02 expenses are not client payments', () => {
  const db = seedData()
  assert.deepEqual(projectFinance(db, project(db, 'P-103')), { paid: 0, pendingInvoices: 0, expenses: 7800, balance: 156000 })
})

test('FN-03 seed totals: received RM 74,000, outstanding RM 808,000, supplier payable RM 7,928', () => {
  const summary = financeSummary(seedData(), seedData().projects)
  assert.deepEqual([summary.paid, summary.outstanding, summary.pendingInvoices, summary.awaitingConfirmation, summary.supplierPayable], [74000, 808000, 68000, 0, 7928])
})

test('FN-04 a final payment counts only for its own project (no match on missing request ids)', () => {
  const db = finalPayment(seedData(), 'P-105', 10000)
  assert.equal(projectFinance(db, project(db, 'P-105')).paid, 10000)
  for (const id of ['P-101', 'P-102', 'P-103', 'P-104', 'P-106']) assert.equal(projectFinance(db, project(db, id)).paid, projectFinance(seedData(), project(seedData(), id)).paid, id)
})

test('FN-05 initial payment is linked to the confirmed project and counted once', () => {
  let db = submitRequest(seedData(), 'C-101', { title: 'Portal', requirements: 'Portal', estimatedBudget: 40000, expectedDate: '2027-06-30' })
  const id = db.requests[0].id
  db = prepareProposal(db, id, { cost: 40000, dueDate: '2027-06-30', deliverables: 'Portal', terms: 'Initial payment', responseDeadline: '2027-01-20' }, '2027-01-10')
  db = recordInitialPayment(decideProposal(db, id, true, '2027-01-12'), id, 12000)
  assert.equal(financeSummary(db, db.projects).awaitingConfirmation, 12000, 'before confirmation it is not counted against any project')
  assert.equal(financeSummary(db, db.projects).paid, 74000)
  db = confirmProject(db, id, 'E-101')
  assert.equal(db.finance.find(item => item.requestId === id).projectId, db.projects[0].id)
  const summary = financeSummary(db, db.projects)
  assert.deepEqual([summary.paid, summary.awaitingConfirmation, projectFinance(db, db.projects[0]).balance], [86000, 0, 28000])
})

test('FN-06 overpayment never produces a negative outstanding balance', () => {
  const db = finalPayment(seedData(), 'P-106', 90000)
  assert.equal(projectFinance(db, project(db, 'P-106')).balance, 0)
})

test('FN-07 an approved change adds its cost and days to the project; a rejected change does not', () => {
  let db = submitChange(seedData(), 'P-101', 'Add export', 'CSV export', 'Olivia Tan')
  const id = db.changes[0].id
  db = evaluateChange(db, id, { estimatedCost: 3000, additionalDays: 5, resources: 1 })
  const before = project(db, 'P-101')
  const approved = decideChange(db, id, true)
  assert.deepEqual([project(approved, 'P-101').budget, project(approved, 'P-101').dueDate], [before.budget + 3000, addDays(before.dueDate, 5)])
  assert.equal(approved.changes[0].appliedToProject, true)
  const rejected = decideChange(db, id, false)
  assert.deepEqual([project(rejected, 'P-101').budget, project(rejected, 'P-101').dueDate], [before.budget, before.dueDate])
  assert.equal(projectFinance(approved, project(approved, 'P-101')).balance, 146000, 'outstanding rises with the approved change')
})

test('FN-08 a zero-cost change approved by the Project Manager extends the date but not the cost', () => {
  let db = submitChange(seedData(), 'P-101', 'Rename labels', 'Wording', 'Olivia Tan')
  const id = db.changes[0].id
  db = evaluateChange(db, id, { estimatedCost: 0, additionalDays: 2, resources: 1 })
  const before = project(db, 'P-101')
  const after = project(authoriseNoCostChange(db, id, true), 'P-101')
  assert.deepEqual([after.budget, after.dueDate], [before.budget, addDays(before.dueDate, 2)])
})

test('FN-09 supplier payables include each supplier agreement charge', () => {
  const rows = supplierPayables(seedData())
  assert.deepEqual(rows.map(row => [row.supplierId, row.subtotal, row.serviceCharge, row.total]), [['S-101', 5000, 250, 5250], ['S-102', 2600, 78, 2678]])
})

test('FN-10 Finance, Reports and Management use the same balances', () => {
  const db = seedData()
  assert.deepEqual(financeSummary(db, db.projects).rows, projectBalances(db, db.projects))
})
