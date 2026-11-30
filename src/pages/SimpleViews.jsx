import { useState } from 'react'
import { byId, formatDate, isOverdue, money, projectHealth, projectMilestones, projectProgress, projectTasks, today } from '../lib/project.js'
import { approveSupplier, completeProject, decideChange, decideProposal, confirmProject, resolveIssue, supplierStatement, updateTask } from '../lib/workflow.js'
import { Button, DataTable, PageTitle, Panel, Status } from '../components/SimpleUI.jsx'

const manager = role => role === 'Administrator' || role === 'Project Manager'
const financeOfficer = role => role === 'Administrator' || role === 'Finance Officer'
const clientName = (db, id) => byId(db.clients, id)?.name || 'Unknown client'
const projectName = (db, id) => byId(db.projects, id)?.name || 'Unknown project'

export function ProjectsView({ db, role, projects, requests, section, setSection, openModal, openProject, run }) {
  return <>
    <PageTitle title="Project Management" description="Follow requests from submission to a confirmed project." />
    <div className="tabs">{role !== 'Supplier' && <button className={section === 'requests' ? 'active' : ''} onClick={() => setSection('requests')}>Project requests</button>}<button className={section === 'projects' ? 'active' : ''} onClick={() => setSection('projects')}>Confirmed projects</button></div>
    {section === 'requests' ? <Panel title="Project requests" action={role === 'Client' && <Button onClick={() => openModal({ type: 'request' })}>Submit request</Button>}>
      <DataTable rows={requests} empty="No project requests have been submitted." columns={[
        { key: 'title', label: 'Request', render: row => <><strong>{row.title}</strong><small className="cell-note">{row.id} · {row.requirements}</small></> },
        { key: 'client', label: 'Client', render: row => clientName(db, row.clientId) },
        { key: 'budget', label: 'Estimated budget', render: row => money(row.estimatedBudget) },
        { key: 'date', label: 'Expected date', render: row => formatDate(row.expectedDate) },
        { key: 'status', label: 'Stage', render: row => <><Status>{row.status}</Status>{row.proposal && <small className="cell-note">Proposal: {money(row.proposal.cost)} · {row.proposal.deliverables}</small>}</> },
        { key: 'action', label: 'Next action', render: row => <RequestAction {...{ row, role, db, openModal, openProject, run }} /> },
      ]} />
      <p className="panel-note">Workflow: request → proposal → client approval → initial payment → project confirmation.</p>
    </Panel> : <Panel title="Confirmed projects">
      <DataTable rows={projects} empty="No confirmed projects yet." columns={[
        { key: 'name', label: 'Project', render: row => <button className="link-button" onClick={() => openProject(row.id)}>{row.name}</button> },
        { key: 'code', label: 'Reference' },
        { key: 'client', label: 'Client', render: row => clientName(db, row.clientId) },
        { key: 'progress', label: 'Progress', render: row => `${projectProgress(db, row)}%` },
        { key: 'health', label: 'Health', render: row => <Status>{row.status === 'Completed' ? 'Completed' : projectHealth(db, row).label}</Status> },
        { key: 'dueDate', label: 'Due', render: row => formatDate(row.dueDate) },
      ]} />
      <p className="panel-note">Health uses task completion, milestone progress, overdue activities, and open issues.</p>
    </Panel>}
  </>
}

function RequestAction({ row, role, db, openModal, openProject, run }) {
  if (row.status === 'Submitted' && manager(role)) return <Button secondary onClick={() => openModal({ type: 'proposal', id: row.id })}>Prepare proposal</Button>
  if (row.status === 'Proposal Sent' && role === 'Client') return <span className="action-pair"><Button secondary onClick={() => run(current => decideProposal(current, row.id, false), 'Proposal cancelled')}>Reject</Button><Button onClick={() => run(current => decideProposal(current, row.id, true), 'Proposal approved')}>Approve</Button></span>
  if (row.status === 'Approved' && financeOfficer(role)) return <Button secondary onClick={() => openModal({ type: 'initialPayment', id: row.id })}>Record payment</Button>
  if (row.status === 'Payment Recorded' && manager(role)) return <Button onClick={() => run(current => confirmProject(current, row.id, 'E-101'), 'Project confirmed with a unique reference')}>Confirm project</Button>
  if (row.status === 'Confirmed') return <button className="link-button" onClick={() => openProject(row.projectId)}>Open {byId(db.projects, row.projectId)?.code}</button>
  return <span className="muted">{row.status === 'Cancelled' ? 'No further action' : 'Awaiting next role'}</span>
}

export function ProjectDetail({ db, role, project, tab, setTab, openModal, run }) {
  const tasks = projectTasks(db, project.id)
  const milestones = projectMilestones(db, project.id)
  const feedback = db.feedback.find(item => item.projectId === project.id)
  const health = projectHealth(db, project)
  const timeline = [
    { id: 'start', title: 'Project started', dueDate: project.startDate, done: true, type: 'Project' },
    ...milestones.map(item => ({ ...item, done: item.completed, type: 'Milestone' })),
    ...tasks.map(item => ({ ...item, done: item.status === 'Done', type: 'Task' })),
    { id: 'finish', title: 'Target completion', dueDate: project.dueDate, done: project.status === 'Completed', type: 'Project' },
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return <>
    <PageTitle title={project.name} description={`${project.code} · ${clientName(db, project.clientId)}`} action={<Status>{project.status}</Status>} />
    <div className="tabs">{['Overview', 'Tasks', 'Nexus Timeline', 'Change Requests', 'Feedback'].map(item => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}</div>
    {tab === 'Overview' && <Panel title="Project details" action={manager(role) && project.status === 'Active' && <Button secondary onClick={() => run(current => completeProject(current, project.id), 'Project marked completed')}>Mark completed</Button>}>
      <dl className="details-grid"><div><dt>Reference</dt><dd>{project.code}</dd></div><div><dt>Project manager</dt><dd>{byId(db.employees, project.managerId)?.name}</dd></div><div><dt>Start date</dt><dd>{formatDate(project.startDate)}</dd></div><div><dt>Target date</dt><dd>{formatDate(project.dueDate)}</dd></div><div><dt>Budget</dt><dd>{money(project.budget)}</dd></div><div><dt>Task progress</dt><dd>{projectProgress(db, project)}%</dd></div><div><dt>Project health</dt><dd><Status>{project.status === 'Completed' ? 'Completed' : health.label}</Status></dd></div><div><dt>Client acceptance</dt><dd>{project.clientAccepted ? 'Accepted' : project.status === 'Completed' ? 'Awaiting client' : 'Not due'}</dd></div></dl>
      <p className="panel-note">{project.description}</p><p className="panel-note">Health reason: {health.reason}. Open issues: {project.openIssues || 0}.</p>
      {project.status === 'Active' && <div className="panel-actions">{(manager(role) || role === 'Software Engineer') && <Button secondary onClick={() => openModal({ type: 'issue', id: project.id })}>Report issue</Button>}{manager(role) && project.openIssues > 0 && <Button secondary onClick={() => run(current => resolveIssue(current, project.id), 'One issue resolved')}>Resolve one issue</Button>}</div>}
      {manager(role) && project.status === 'Active' && <p className="panel-note">A project can be marked completed after all its tasks and milestones are done.</p>}
    </Panel>}
    {tab === 'Tasks' && <Panel title="Project tasks" action={manager(role) && project.status === 'Active' && <Button onClick={() => openModal({ type: 'task', projectId: project.id })}>Assign task</Button>}><TaskTable {...{ db, role, tasks, run }} /></Panel>}
    {tab === 'Nexus Timeline' && <Panel title="Nexus Timeline" action={manager(role) && project.status === 'Active' && <Button secondary onClick={() => openModal({ type: 'milestone', id: project.id })}>Add milestone</Button>}>
      <ol className="timeline-list">{timeline.map(item => <li key={item.id}><span className="timeline-date">{formatDate(item.dueDate)}</span><div><strong>{item.title}</strong><small>{item.type}</small></div><Status>{item.done ? 'Done' : isOverdue(item.dueDate) ? 'Overdue' : 'Upcoming'}</Status>{item.type === 'Milestone' && !item.done && manager(role) && <Button secondary onClick={() => run(current => ({ ...current, milestones: current.milestones.map(m => m.id === item.id ? { ...m, completed: true } : m) }), 'Milestone completed')}>Complete</Button>}</li>)}</ol>
    </Panel>}
    {tab === 'Change Requests' && <ChangeList {...{ db, role, changes: db.changes.filter(item => item.projectId === project.id), openModal, run }} projectId={project.id} />}
    {tab === 'Feedback' && <Panel title="Client feedback" action={role === 'Client' && project.status === 'Completed' && !project.clientAccepted && <Button onClick={() => openModal({ type: 'feedback', id: project.id })}>Accept and give feedback</Button>}>
      {feedback ? <p><strong>{feedback.rating}/5</strong> · {feedback.comment}<small className="cell-note">Submitted {formatDate(feedback.date)}</small></p> : <p className="empty-message">{project.status === 'Completed' ? 'Awaiting client acceptance and feedback.' : 'Feedback is available after project completion.'}</p>}
    </Panel>}
  </>
}

function TaskTable({ db, role, tasks, run, openProject }) {
  const editable = manager(role) || role === 'Software Engineer'
  return <DataTable rows={tasks} empty="No tasks have been assigned." columns={[
    { key: 'title', label: 'Task', render: task => <><strong>{task.title}</strong><small className="cell-note">{task.id}</small></> },
    { key: 'project', label: 'Project', render: task => openProject ? <button className="link-button" onClick={() => openProject(task.projectId)}>{projectName(db, task.projectId)}</button> : projectName(db, task.projectId) },
    { key: 'assignee', label: 'Employee', render: task => byId(db.employees, task.assigneeId)?.name || 'Unassigned' },
    { key: 'dueDate', label: 'Due', render: task => <span className={isOverdue(task.dueDate, task.status === 'Done') ? 'overdue' : ''}>{formatDate(task.dueDate)}</span> },
    { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status', render: task => editable && byId(db.projects, task.projectId)?.status === 'Active' ? <select className="table-select" aria-label={`Status for ${task.title}`} value={task.status} onChange={event => run(current => updateTask(current, task.id, event.target.value), 'Task status updated')}><option>To Do</option><option>In Progress</option><option>Done</option></select> : <Status>{task.status}</Status> },
  ]} />
}

export function TasksView({ db, role, tasks, projects, openModal, openProject, run }) {
  return <><PageTitle title="Task Management" description="Assign work and update task progress." action={manager(role) && <Button onClick={() => openModal({ type: 'task' })}>Assign task</Button>} /><Panel title="Tasks"><TaskTable {...{ db, role, tasks, openProject, run }} /></Panel></>
}

export function ClientsView({ db, openModal }) {
  return <><PageTitle title="Client Management" description="Client accounts and contact details." action={<Button onClick={() => openModal({ type: 'client' })}>Add client</Button>} /><Panel title="Clients"><DataTable rows={db.clients} columns={[
    { key: 'name', label: 'Company' }, { key: 'industry', label: 'Industry' }, { key: 'contact', label: 'Contact' }, { key: 'email', label: 'Email' }, { key: 'status', label: 'Status', render: client => <Status>{client.status}</Status> },
  ]} /></Panel></>
}

export function EmployeesView({ db, openModal, run }) {
  return <><PageTitle title="Employee Management" description="Skills, availability and basic workload information." action={<Button onClick={() => openModal({ type: 'employee' })}>Add employee</Button>} /><Panel title="Employees"><DataTable rows={db.employees} columns={[
    { key: 'name', label: 'Employee' }, { key: 'role', label: 'Role' }, { key: 'skills', label: 'Skills', render: employee => employee.skills || '—' },
    { key: 'availability', label: 'Availability', render: employee => <select className="table-select" value={employee.availability || 'Available'} onChange={event => run(current => ({ ...current, employees: current.employees.map(item => item.id === employee.id ? { ...item, availability: event.target.value } : item) }), 'Availability updated')}><option>Available</option><option>Limited</option><option>Unavailable</option></select> },
    { key: 'allocation', label: 'Allocation', render: employee => <input className="small-input" type="number" min="0" max="100" defaultValue={employee.allocation} aria-label={`Allocation for ${employee.name}`} onBlur={event => { const value = Number(event.target.value); if (value !== Number(employee.allocation) && value >= 0 && value <= 100) run(current => ({ ...current, employees: current.employees.map(item => item.id === employee.id ? { ...item, allocation: value } : item) }), 'Allocation updated') }} /> },
  ]} /></Panel></>
}

export function SuppliersView({ db, role, openModal, run }) {
  const visible = role === 'Supplier' ? db.suppliers.filter(supplier => supplier.contact === 'Ethan Price' || supplier.submittedBy === 'Ethan Price') : db.suppliers
  const [month, setMonth] = useState(() => db.supplierPayments[0]?.month || today().slice(0, 7))
  const current = visible.find(supplier => supplier.status === 'Approved') || visible[0]
  const statement = current ? supplierStatement(db, current.id, month) : { items: [], total: 0 }
  return <><PageTitle title="Supplier Management" description="Supplier registration, approval and monthly statements." action={<Button onClick={() => openModal({ type: 'supplier' })}>Register supplier</Button>} /><Panel title="Suppliers"><DataTable rows={visible} columns={[
    { key: 'name', label: 'Supplier' }, { key: 'category', label: 'Service' }, { key: 'contact', label: 'Contact' }, { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status', render: supplier => <Status>{supplier.status}</Status> },
    { key: 'action', label: 'Action', render: supplier => supplier.status === 'Pending Approval' && manager(role) ? <Button secondary onClick={() => run(currentDb => approveSupplier(currentDb, supplier.id), 'Supplier approved')}>Approve</Button> : '—' },
  ]} /></Panel>
    {role === 'Supplier' && current && <Panel title={`Monthly statement — ${current.name}`}><label className="inline-field">Month <input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label><DataTable rows={statement.items} empty="No payments recorded for this month." columns={[{ key: 'date', label: 'Date', render: row => formatDate(row.date) }, { key: 'description', label: 'Service' }, { key: 'amount', label: 'Amount', render: row => money(row.amount) }]} /><p className="statement-total">Total: {money(statement.total)}</p></Panel>}
  </>
}

function ChangeList({ db, role, changes, openModal, run, projectId }) {
  const canSubmit = !projectId || byId(db.projects, projectId)?.status === 'Active'
  return <Panel title="Change requests" action={canSubmit && (manager(role) || role === 'Client') && <Button onClick={() => openModal({ type: 'change', projectId })}>Submit change</Button>}>
    <DataTable rows={changes} empty="No change requests yet." columns={[
      { key: 'title', label: 'Change', render: change => <><strong>{change.title}</strong><small className="cell-note">{change.description}</small></> },
      { key: 'project', label: 'Project', render: change => projectName(db, change.projectId) },
      { key: 'impact', label: 'Impact preview', render: change => change.status === 'Pending Evaluation' ? 'Awaiting evaluation' : <span>{money(change.estimatedCost)} · +{change.additionalDays} days · {change.resources} employee(s)</span> },
      { key: 'status', label: 'Status', render: change => <Status>{change.status}</Status> },
      { key: 'action', label: 'Action', render: change => change.status === 'Pending Evaluation' && manager(role) ? <Button secondary onClick={() => openModal({ type: 'impact', id: change.id })}>Evaluate</Button> : change.status === 'Awaiting Client' && role === 'Client' ? <span className="action-pair"><Button secondary onClick={() => run(current => decideChange(current, change.id, false), 'Change rejected')}>Reject</Button><Button onClick={() => run(current => decideChange(current, change.id, true), 'Change approved')}>Approve</Button></span> : '—' },
    ]} /><p className="panel-note">Additional work requires client approval after the impact preview.</p>
  </Panel>
}

export function ChangesView({ db, role, changes, openModal, run }) {
  return <><PageTitle title="Change Requests" description="Review cost, time and employee impact before approval." /><ChangeList {...{ db, role, changes, openModal, run }} /></>
}

export function FinanceView({ db, role, projects, requests, openModal }) {
  const [supplierId, setSupplierId] = useState(() => db.suppliers.find(item => item.status === 'Approved')?.id || '')
  const [month, setMonth] = useState(() => db.supplierPayments[0]?.month || today().slice(0, 7))
  const statement = supplierStatement(db, supplierId, month)
  const approved = requests.filter(request => request.status === 'Approved')
  const balances = projects.map(project => {
    const paid = db.finance.filter(item => (item.projectId === project.id || item.requestId === project.requestId) && ['Initial Payment', 'Final Payment'].includes(item.type)).reduce((sum, item) => sum + Number(item.amount), 0)
    return { ...project, paid, balance: Math.max(0, Number(project.budget) - paid) }
  })
  return <><PageTitle title="Finance Management" description="Demonstration payment records and supplier statements." action={financeOfficer(role) && <Button onClick={() => openModal({ type: 'finalPayment' })}>Record project payment</Button>} />
    <Panel title="Approved proposals awaiting initial payment"><DataTable rows={approved} empty="No initial payments are pending." columns={[{ key: 'title', label: 'Request' }, { key: 'client', label: 'Client', render: row => clientName(db, row.clientId) }, { key: 'cost', label: 'Approved cost', render: row => money(row.proposal?.cost) }, { key: 'action', label: 'Action', render: row => financeOfficer(role) ? <Button secondary onClick={() => openModal({ type: 'initialPayment', id: row.id })}>Record initial payment</Button> : '—' }]} /></Panel>
    <Panel title="Project balances"><DataTable rows={balances} columns={[{ key: 'name', label: 'Project' }, { key: 'budget', label: 'Approved cost', render: row => money(row.budget) }, { key: 'paid', label: 'Client payments', render: row => money(row.paid) }, { key: 'balance', label: 'Outstanding', render: row => money(row.balance) }]} /></Panel>
    <Panel title="Payment records"><DataTable rows={db.finance} columns={[{ key: 'date', label: 'Date', render: row => formatDate(row.date) }, { key: 'description', label: 'Description' }, { key: 'type', label: 'Type' }, { key: 'amount', label: 'Amount', render: row => money(row.amount) }, { key: 'status', label: 'Status', render: row => <Status>{row.status}</Status> }]} /></Panel>
    <Panel title="Supplier monthly statement" action={financeOfficer(role) && <Button secondary onClick={() => openModal({ type: 'supplierPayment' })}>Record supplier payment</Button>}>
      <div className="statement-filters"><label className="inline-field">Supplier <select value={supplierId} onChange={event => setSupplierId(event.target.value)}>{db.suppliers.filter(item => item.status === 'Approved').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="inline-field">Month <input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>
      <DataTable rows={statement.items} empty="No supplier payments for this month." columns={[{ key: 'date', label: 'Date', render: row => formatDate(row.date) }, { key: 'description', label: 'Service' }, { key: 'amount', label: 'Amount', render: row => money(row.amount) }]} /><p className="statement-total">Statement total: {money(statement.total)}</p>
    </Panel><p className="demo-hint">Records are local demonstration entries. No banking transaction is processed.</p>
  </>
}

export function MeetingsView({ db, role, meetings, openModal }) {
  return <><PageTitle title="Meetings" description="Simple meeting schedule for project communication." action={manager(role) && <Button onClick={() => openModal({ type: 'meeting' })}>Schedule meeting</Button>} /><Panel title="Scheduled meetings"><DataTable rows={meetings} columns={[{ key: 'date', label: 'Date', render: row => `${formatDate(row.date)} · ${row.time}` }, { key: 'title', label: 'Meeting' }, { key: 'project', label: 'Project', render: row => projectName(db, row.projectId) }, { key: 'attendees', label: 'Attendees' }]} /></Panel></>
}

export function ReportsView({ db, projects, role }) {
  const feedback = db.feedback.filter(item => projects.some(project => project.id === item.projectId))
  return <><PageTitle title="Reports and Feedback" description="Basic project status and client feedback for demonstration." />
    <Panel title="Project status report"><DataTable rows={projects} columns={[{ key: 'code', label: 'Reference' }, { key: 'name', label: 'Project' }, { key: 'progress', label: 'Progress', render: row => `${projectProgress(db, row)}%` }, { key: 'health', label: 'Health', render: row => <Status>{row.status === 'Completed' ? 'Completed' : projectHealth(db, row).label}</Status> }, { key: 'accepted', label: 'Accepted', render: row => row.clientAccepted ? 'Yes' : 'No' }]} /></Panel>
    <Panel title="Client feedback"><DataTable rows={feedback} empty="No client feedback recorded yet." columns={[{ key: 'project', label: 'Project', render: row => projectName(db, row.projectId) }, { key: 'rating', label: 'Rating', render: row => `${row.rating}/5` }, { key: 'comment', label: 'Comment' }, { key: 'date', label: 'Date', render: row => formatDate(row.date) }]} /></Panel>
  </>
}
