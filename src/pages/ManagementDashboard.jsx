import { financeSummary } from '../lib/finance.js'
import { byId, money, projectHealth, projectProgress } from '../lib/project.js'
import { DataTable, PageTitle, Panel, Status } from '../components/SimpleUI.jsx'

// Read-only overview for senior management. It only reads existing records and reuses the Finance and health calculations.
export default function ManagementDashboard({ db, projects, openProject }) {
  const active = projects.filter(project => project.status === 'Active')
  const completed = projects.filter(project => project.status === 'Completed')
  const delayed = active.filter(project => projectHealth(db, project).label === 'Delayed')
  const finance = financeSummary(db, projects)
  const { rows: balances, paid, outstanding, suppliers: supplierRows, supplierPayable } = finance

  const openTasks = employeeId => db.tasks.filter(task => task.assigneeId === employeeId && task.status !== 'Done' && byId(db.projects, task.projectId)?.status === 'Active').length
  const averageAllocation = db.employees.length ? Math.round(db.employees.reduce((sum, employee) => sum + Number(employee.allocation || 0), 0) / db.employees.length) : 0

  return <>
    <PageTitle title="Management Dashboard" description="Read-only overview of projects, payments, suppliers and resources." />
    <div className="summary-grid">
      <div><span>Total projects</span><strong>{projects.length}</strong></div>
      <div><span>Active projects</span><strong>{active.length}</strong></div>
      <div><span>Completed projects</span><strong>{completed.length}</strong></div>
      <div><span>Delayed projects</span><strong>{delayed.length}</strong></div>
    </div>
    <div className="summary-grid">
      <div><span>Client payments received</span><strong>{money(paid)}</strong></div>
      <div><span>Outstanding balances</span><strong>{money(outstanding)}</strong></div>
      <div><span>Supplier amounts payable</span><strong>{money(supplierPayable)}</strong></div>
      <div><span>Average staff allocation</span><strong>{averageAllocation}%</strong></div>
    </div>
    <Panel title="Project finance and health">
      <DataTable rows={balances} columns={[
        { key: 'name', label: 'Project', render: row => <button className="link-button" onClick={() => openProject(row.id)}>{row.name}</button> },
        { key: 'code', label: 'Reference' },
        { key: 'health', label: 'Health', render: row => <Status>{row.status === 'Completed' ? 'Completed' : projectHealth(db, row).label}</Status> },
        { key: 'progress', label: 'Progress', render: row => `${projectProgress(db, row)}%` },
        { key: 'budget', label: 'Approved cost', render: row => money(row.budget) },
        { key: 'paid', label: 'Client payments', render: row => money(row.paid) },
        { key: 'balance', label: 'Outstanding', render: row => money(row.balance) },
      ]} />
      <p className="panel-note">Client payments received = initial and final payments plus invoices marked Paid. Outstanding = approved cost (including approved change requests) − client payments received. Pending invoices ({money(finance.pendingInvoices)}) are still outstanding.{finance.awaitingConfirmation > 0 && ` Initial payments for requests not yet confirmed as projects: ${money(finance.awaitingConfirmation)}.`}</p>
    </Panel>
    <Panel title="Supplier payment summary">
      <DataTable rows={supplierRows} empty="No supplier services recorded." columns={[
        { key: 'supplier', label: 'Supplier', render: row => byId(db.suppliers, row.supplierId)?.name || row.supplierId },
        { key: 'month', label: 'Month' },
        { key: 'subtotal', label: 'Approved services', render: row => money(row.subtotal) },
        { key: 'charge', label: 'Service charge', render: row => `${money(row.serviceCharge)} (${row.serviceChargeRate}%)` },
        { key: 'total', label: 'Amount payable', render: row => money(row.total) },
      ]} />
    </Panel>
    <Panel title="Resource allocation">
      <DataTable rows={db.employees} columns={[
        { key: 'name', label: 'Employee' }, { key: 'role', label: 'Role' },
        { key: 'availability', label: 'Availability', render: row => row.availability || 'Available' },
        { key: 'allocation', label: 'Allocation', render: row => `${Number(row.allocation) || 0}%` },
        { key: 'tasks', label: 'Open tasks on active projects', render: row => openTasks(row.id) },
      ]} />
    </Panel>
    <p className="demo-hint">Management has view-only access. Creating, approving and administering records stays with the Administrator and the operational roles.</p>
  </>
}
