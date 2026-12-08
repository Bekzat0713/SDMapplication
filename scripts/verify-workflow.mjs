import assert from 'node:assert/strict'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'
import { seedData } from '../src/data/seed.js'
import { projectHealth, projectProgress, today } from '../src/lib/project.js'
import {
  acceptProject, addTask, approveSupplier, completeProject, confirmProject,
  decideChange, decideProposal, evaluateChange, prepareProposal,
  recordInitialPayment, recordSupplierPayment, registerSupplier, resolveIssue,
  submitChange, submitRequest, supplierStatement, updateTask,
} from '../src/lib/workflow.js'

let db = seedData()
assert.equal(projectHealth(db, db.projects.find(item => item.id === 'P-101')).label, 'On Track')
assert.equal(projectHealth(db, db.projects.find(item => item.id === 'P-102')).label, 'At Risk')
assert.equal(projectHealth(db, db.projects.find(item => item.id === 'P-103')).label, 'Delayed')

// Complete the nine-step client-to-feedback demonstration using the same rules as the UI.
db = submitRequest(db, 'C-101', { title: 'Assignment Demo Project', requirements: 'A simple test portal', estimatedBudget: 50000, expectedDate: today() })
const requestId = db.requests[0].id
assert.equal(db.requests[0].status, 'Submitted')
db = prepareProposal(db, requestId, { cost: 48000, dueDate: today(), deliverables: 'Portal and user guide', terms: 'Initial payment required' })
assert.equal(db.requests[0].status, 'Proposal Sent')
db = decideProposal(db, requestId, true)
assert.equal(db.requests[0].status, 'Approved')
assert.throws(() => confirmProject(db, requestId, 'E-101'), /initial payment/i)
db = recordInitialPayment(db, requestId, 12000)
assert.equal(db.requests[0].status, 'Payment Recorded')
db = confirmProject(db, requestId, 'E-101')
const project = db.projects[0]
assert.equal(db.requests[0].projectId, project.id)
assert.ok(project.code.startsWith('NOVA-'))
assert.equal(new Set(db.projects.map(item => item.code)).size, db.projects.length)
db = addTask(db, { projectId: project.id, title: 'Build portal', assigneeId: 'E-102', dueDate: today(), priority: 'Medium' })
const taskId = db.tasks[0].id
db = updateTask(db, taskId, 'In Progress')
assert.equal(db.tasks[0].status, 'In Progress')
db = updateTask(db, taskId, 'Done')
assert.equal(projectProgress(db, project), 100)
db = submitChange(db, project.id, 'Add export', 'Client requests a CSV export', 'Olivia Tan')
const changeId = db.changes[0].id
db = evaluateChange(db, changeId, { estimatedCost: 3000, additionalDays: 2, resources: 1 })
assert.equal(db.changes[0].status, 'Awaiting Client')
db = decideChange(db, changeId, true)
assert.equal(db.changes[0].status, 'Approved')
db = completeProject(db, project.id)
db = acceptProject(db, project.id, 5, 'Accepted after review')
assert.equal(db.projects[0].clientAccepted, true)
assert.equal(db.feedback[0].rating, 5)

db = registerSupplier(db, { name: 'Demo Supplier', category: 'Testing', contact: 'Ethan Price', email: 'demo@example.test', submittedBy: 'Ethan Price' })
const supplierId = db.suppliers[0].id
assert.equal(db.suppliers[0].status, 'Pending Approval')
db = approveSupplier(db, supplierId)
db = recordSupplierPayment(db, { supplierId, month: today().slice(0, 7), amount: 800, description: 'Monthly test service' })
assert.equal(supplierStatement(db, supplierId, today().slice(0, 7)).total, 800)
db = { ...db, projects: db.projects.map(item => item.id === project.id ? { ...item, openIssues: 1 } : item), issues: [{ id: 'I-101', projectId: project.id, title: 'Review note', status: 'Open' }] }
db = resolveIssue(db, project.id)
assert.equal(db.projects.find(item => item.id === project.id).openIssues, 0)
assert.equal(db.issues[0].status, 'Resolved')

// Render all roles and page components to catch missing imports and runtime errors.
const saved = new Map()
globalThis.localStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) }
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: App } = await vite.ssrLoadModule('/src/SimpleApp.jsx')
  for (const role of ['Administrator', 'Project Manager', 'Client', 'Software Engineer', 'Finance Officer', 'Supplier', 'Management']) {
    saved.set('novatech-nexus-role-v1', role)
    const html = renderToString(React.createElement(App))
    assert.match(html, /NovaTech Nexus/)
    assert.match(html, /Dashboard/)
    if (role === 'Client') assert.doesNotMatch(html, /Employee Management/)
    if (role === 'Administrator') assert.match(html, />Employees</)
    if (role === 'Management') {
      assert.match(html, /Management Dashboard/)
      assert.doesNotMatch(html, />Employees<|>Finance<|>Clients</)
    }
  }

  const views = await vite.ssrLoadModule('/src/pages/SimpleViews.jsx')
  const noop = () => {}
  const common = { db, role: 'Administrator', projects: db.projects, requests: db.requests, tasks: db.tasks, changes: db.changes, meetings: db.meetings, openModal: noop, openProject: noop, run: noop }
  const cases = [
    [views.ProjectsView, { ...common, section: 'requests', setSection: noop }],
    [views.ProjectsView, { ...common, section: 'projects', setSection: noop }],
    [views.TasksView, common], [views.ClientsView, common], [views.EmployeesView, common],
    [views.SuppliersView, common], [views.FinanceView, common], [views.ChangesView, common],
    [views.MeetingsView, common], [views.ReportsView, common],
  ]
  for (const [View, props] of cases) assert.ok(renderToString(React.createElement(View, props)).length > 100)
  for (const tab of ['Overview', 'Tasks', 'Nexus Timeline', 'Change Requests', 'Feedback']) {
    assert.ok(renderToString(React.createElement(views.ProjectDetail, { ...common, project: db.projects[0], tab, setTab: noop })).length > 100)
  }
  const { default: SimpleForm } = await vite.ssrLoadModule('/src/components/SimpleForm.jsx')
  for (const type of ['request', 'proposal', 'initialPayment', 'client', 'register', 'employee', 'supplier', 'supplierPayment', 'task', 'milestone', 'issue', 'change', 'impact', 'meeting', 'minutes', 'feedback', 'finalPayment']) {
    renderToString(React.createElement(SimpleForm, { modal: { type, id: ['milestone', 'issue', 'feedback'].includes(type) ? project.id : type === 'impact' ? changeId : type === 'minutes' ? 'MT-101' : requestId }, db, projects: db.projects, error: null, onClose: noop, onSave: noop }))
  }
  const management = await vite.ssrLoadModule('/src/pages/ManagementDashboard.jsx')
  assert.match(renderToString(React.createElement(management.default, { db, projects: db.projects, openProject: noop })), /Supplier payment summary/)
} finally {
  await vite.close()
}

console.log('Verified the full project workflow, supplier statement, seven roles, all views and forms.')
