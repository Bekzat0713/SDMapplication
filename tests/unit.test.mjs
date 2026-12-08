// Unit tests for the NovaTech Nexus prototype business rules (run with: node --test tests/)
import test from 'node:test'
import assert from 'node:assert/strict'
import { seedData } from '../src/data/seed.js'
import { projectHealth } from '../src/lib/project.js'
import {
  submitRequest, prepareProposal, decideProposal, recordInitialPayment, confirmProject,
  submitChange, evaluateChange, decideChange, registerSupplier, approveSupplier,
  recordSupplierPayment, supplierStatement,
} from '../src/lib/workflow.js'

const validRequest = { title: 'Staff Portal', requirements: 'Leave and claims portal', estimatedBudget: 40000, expectedDate: '2027-06-30' }
const withProposal = () => {
  let db = submitRequest(seedData(), 'C-101', validRequest)
  const id = db.requests[0].id
  db = prepareProposal(db, id, { cost: 40000, dueDate: '2027-06-30', deliverables: 'Portal', terms: 'Initial payment required' })
  return { db, id }
}

test('UT-01 valid project request is saved as Submitted', () => {
  const db = submitRequest(seedData(), 'C-101', validRequest)
  assert.equal(db.requests[0].status, 'Submitted')
})
test('UT-02 request with an empty title is rejected', () => {
  assert.throws(() => submitRequest(seedData(), 'C-101', { ...validRequest, title: '' }), /Complete all request fields/)
})
test('UT-03 request with a zero budget is rejected', () => {
  assert.throws(() => submitRequest(seedData(), 'C-101', { ...validRequest, estimatedBudget: 0 }), /greater than zero/)
})
test('UT-04 client approval moves the proposal to Approved', () => {
  const { db, id } = withProposal()
  assert.equal(decideProposal(db, id, true).requests[0].status, 'Approved')
})
test('UT-05 client rejection cancels the request', () => {
  const { db, id } = withProposal()
  assert.equal(decideProposal(db, id, false).requests[0].status, 'Cancelled')
})
test('UT-06 initial payment before approval is refused', () => {
  const { db, id } = withProposal()
  assert.throws(() => recordInitialPayment(db, id, 12000), /approve the proposal first/)
})
test('UT-07 initial payment above the proposal cost is refused', () => {
  const { db, id } = withProposal()
  assert.throws(() => recordInitialPayment(decideProposal(db, id, true), id, 50000), /cannot exceed/)
})
test('UT-08 project cannot be confirmed before payment is recorded', () => {
  const { db, id } = withProposal()
  assert.throws(() => confirmProject(decideProposal(db, id, true), id, 'E-101'), /initial payment are required/)
})
test('UT-09 confirmation after payment creates a unique NOVA reference', () => {
  const { db: start, id } = withProposal()
  const db = confirmProject(recordInitialPayment(decideProposal(start, id, true), id, 12000), id, 'E-101')
  assert.equal(db.requests[0].status, 'Confirmed')
  assert.match(db.projects[0].code, /^NOVA-\d{3}$/)
  assert.equal(new Set(db.projects.map(p => p.code)).size, db.projects.length)
})
test('UT-10 change evaluation records cost, days and resources and waits for the client', () => {
  let db = submitChange(seedData(), 'P-101', 'Add export', 'CSV export of reports', 'Olivia Tan')
  db = evaluateChange(db, db.changes[0].id, { estimatedCost: 3000, additionalDays: 2, resources: 1 })
  assert.deepEqual([db.changes[0].estimatedCost, db.changes[0].additionalDays, db.changes[0].resources, db.changes[0].status], [3000, 2, 1, 'Awaiting Client'])
})
test('UT-11 client approval of an additional-cost change sets Approved; rejection sets Rejected', () => {
  let db = submitChange(seedData(), 'P-101', 'Add export', 'CSV export of reports', 'Olivia Tan')
  db = evaluateChange(db, db.changes[0].id, { estimatedCost: 3000, additionalDays: 2, resources: 1 })
  assert.equal(decideChange(db, db.changes[0].id, true).changes[0].status, 'Approved')
  assert.equal(decideChange(db, db.changes[0].id, false).changes[0].status, 'Rejected')
})
test('UT-12 supplier payment is refused until the supplier is approved', () => {
  let db = registerSupplier(seedData(), { name: 'Test Supplier', category: 'Testing', contact: 'Ann', email: 'ann@example.test' })
  const id = db.suppliers[0].id
  const payment = { supplierId: id, month: '2027-03', amount: 500, description: 'March testing' }
  assert.throws(() => recordSupplierPayment(db, payment), /Approve the supplier/)
  db = approveSupplier(db, id)
  assert.equal(recordSupplierPayment(db, payment).supplierPayments[0].amount, 500)
})
test('UT-13 monthly supplier statement totals only that supplier and month', () => {
  let db = approveSupplier(registerSupplier(seedData(), { name: 'Test Supplier', category: 'Testing', contact: 'Ann', email: 'ann@example.test' }), 'S-104')
  db = recordSupplierPayment(db, { supplierId: 'S-104', month: '2027-03', amount: 500, description: 'Item 1' })
  db = recordSupplierPayment(db, { supplierId: 'S-104', month: '2027-03', amount: 300, description: 'Item 2' })
  db = recordSupplierPayment(db, { supplierId: 'S-104', month: '2027-04', amount: 900, description: 'Next month' })
  assert.equal(supplierStatement(db, 'S-104', '2027-03').total, 800)
})
test('UT-14 Project Health Indicator gives On Track, At Risk and Delayed for the seed projects', () => {
  const db = seedData()
  const label = id => projectHealth(db, db.projects.find(p => p.id === id)).label
  assert.deepEqual([label('P-101'), label('P-102'), label('P-103')], ['On Track', 'At Risk', 'Delayed'])
})
