import { supplierStatement } from './workflow.js'

// One set of financial definitions for Finance, Reports and the Management dashboard.
// Client payment received: an initial or final payment, or an invoice marked Paid.
// Outstanding: approved project cost (including approved change requests) minus client payments received, never below zero.
// Pending invoices are billed but not yet received, so they remain part of the outstanding balance.
export const isClientPayment = record => ['Initial Payment', 'Final Payment'].includes(record.type) || (record.type === 'Invoice' && record.status === 'Paid')
export const belongsToProject = (record, project) => record.projectId === project.id || (Boolean(record.requestId) && record.requestId === project.requestId)
const sum = (records) => records.reduce((total, record) => total + Number(record.amount || 0), 0)

export function projectFinance(db, project) {
  const records = db.finance.filter(record => belongsToProject(record, project))
  const paid = sum(records.filter(isClientPayment))
  const pendingInvoices = sum(records.filter(record => record.type === 'Invoice' && record.status !== 'Paid'))
  const expenses = sum(records.filter(record => record.type === 'Expense'))
  return { paid, pendingInvoices, expenses, balance: Math.max(0, Number(project.budget) - paid) }
}

export const projectBalances = (db, projects) => projects.map(project => ({ ...project, ...projectFinance(db, project) }))

// Supplier amount payable per supplier and month: approved services plus the service charge in that supplier's agreement.
export function supplierPayables(db) {
  const periods = [...new Set(db.supplierPayments.map(payment => `${payment.supplierId}|${payment.month}`))]
  return periods.map(key => {
    const [supplierId, month] = key.split('|')
    return { id: key, supplierId, month, ...supplierStatement(db, supplierId, month) }
  }).sort((a, b) => b.month.localeCompare(a.month) || a.supplierId.localeCompare(b.supplierId))
}

export function financeSummary(db, projects) {
  const rows = projectBalances(db, projects)
  const linked = new Set(db.finance.filter(record => projects.some(project => belongsToProject(record, project))).map(record => record.id))
  const suppliers = supplierPayables(db)
  return {
    rows,
    paid: rows.reduce((total, row) => total + row.paid, 0),
    outstanding: rows.reduce((total, row) => total + row.balance, 0),
    pendingInvoices: rows.reduce((total, row) => total + row.pendingInvoices, 0),
    // Initial payments for requests that are not yet confirmed projects.
    awaitingConfirmation: sum(db.finance.filter(record => isClientPayment(record) && !linked.has(record.id) && record.requestId && !record.projectId)),
    suppliers,
    supplierPayable: Math.round(suppliers.reduce((total, row) => total + row.total, 0) * 100) / 100,
  }
}
