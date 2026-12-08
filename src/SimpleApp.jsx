import { useEffect, useMemo, useState } from 'react'
import { roles, rolePeople, seedData } from './data/seed.js'
import { navigation, seesRequests } from './lib/access.js'
import { byId, nextId, today } from './lib/project.js'
import { CLIENT_KEY, DATA_KEY, DEFAULT_CLIENT_ID, loadData, ROLE_KEY } from './lib/storage.js'
import {
  acceptProject, addTask, evaluateChange, expireProposals, prepareProposal, recordInitialPayment,
  recordMeetingOutcome, recordSupplierPayment, registerClient, registerSupplier, scheduleMeeting, submitChange, submitRequest,
} from './lib/workflow.js'
import Dashboard from './pages/SimpleDashboard.jsx'
import ManagementDashboard from './pages/ManagementDashboard.jsx'
import {
  ChangesView, ClientsView, EmployeesView, FinanceView, MeetingsView,
  ProjectDetail, ProjectsView, ReportsView, SuppliersView, TasksView,
} from './pages/SimpleViews.jsx'
import SimpleForm from './components/SimpleForm.jsx'

const EXPIRY_CHECK_MS = 60 * 1000
const savedMessages = {
  request: 'Project request submitted', proposal: 'Proposal sent to the client', initialPayment: 'Initial payment recorded',
  impact: 'Impact preview saved', supplier: 'Supplier submitted for approval', supplierPayment: 'Supplier service recorded',
  client: 'Client added', meeting: 'Meeting scheduled', minutes: 'Meeting outcomes recorded',
}

export default function App() {
  const [db, setDb] = useState(loadData)
  const [role, setRole] = useState(() => roles.includes(localStorage.getItem(ROLE_KEY)) ? localStorage.getItem(ROLE_KEY) : 'Administrator')
  // The Client demo role acts for one client account; it can be switched to any registered client (no login exists).
  const [clientId, setClientId] = useState(() => localStorage.getItem(CLIENT_KEY) || DEFAULT_CLIENT_ID)
  const [page, setPage] = useState('dashboard')
  const [projectId, setProjectId] = useState(null)
  const [projectSection, setProjectSection] = useState('requests')
  const [detailTab, setDetailTab] = useState('Overview')
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const [formError, setFormError] = useState(null)
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => { localStorage.setItem(DATA_KEY, JSON.stringify(db)) }, [db])
  useEffect(() => { localStorage.setItem(ROLE_KEY, role) }, [role])
  useEffect(() => { localStorage.setItem(CLIENT_KEY, clientId) }, [clientId])
  // Proposals past their client response deadline are cancelled automatically, also while the app stays open.
  useEffect(() => {
    const timer = setInterval(() => setDb(current => expireProposals(current)), EXPIRY_CHECK_MS)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!navigation.find(item => item.id === page)?.roles.includes(role)) setPage('dashboard')
    setProjectId(null)
    if (!seesRequests(role)) setProjectSection('projects')
  }, [role, clientId])

  const activeClient = byId(db.clients, clientId) || byId(db.clients, DEFAULT_CLIENT_ID) || db.clients[0]
  const projects = useMemo(() => db.projects.filter(item => role === 'Client' ? item.clientId === activeClient?.id : role === 'Supplier' ? ['P-101', 'P-103'].includes(item.id) : true), [db, role, activeClient])
  const requests = db.requests.filter(item => role === 'Client' ? item.clientId === activeClient?.id : !seesRequests(role) ? false : true)
  const person = role === 'Client' ? activeClient?.contact || rolePeople.Client[0] : rolePeople[role][0]
  const projectIds = new Set(projects.map(item => item.id))
  const tasks = db.tasks.filter(item => projectIds.has(item.projectId) && (role !== 'Software Engineer' || item.assigneeId === 'E-102'))
  const changes = db.changes.filter(item => projectIds.has(item.projectId))
  const meetings = db.meetings.filter(item => projectIds.has(item.projectId))
  const selectedProject = byId(projects, projectId)

  function go(destination) {
    setPage(destination)
    setProjectId(null)
    if (destination === 'projects' && !seesRequests(role)) setProjectSection('projects')
    setMobileMenu(false)
    setNotice(null)
  }

  function openProject(id) {
    setPage('projects')
    setProjectSection('projects')
    setProjectId(id)
    setDetailTab('Overview')
    setMobileMenu(false)
  }

  function run(transform, message) {
    try {
      setDb(transform(db))
      setNotice({ text: message, error: false })
      return true
    } catch (error) {
      setNotice({ text: error.message, error: true })
      return false
    }
  }

  function openModal(next) {
    setFormError(null)
    setModal(next)
  }

  function closeModal() {
    setFormError(null)
    setModal(null)
  }

  function saveForm(context, values) {
    const type = context.type
    const transform = current => {
      if (type === 'request') return submitRequest(current, activeClient.id, values)
      if (type === 'proposal') return prepareProposal(current, context.id, values)
      if (type === 'initialPayment') return recordInitialPayment(current, context.id, values.amount)
      if (type === 'task') return addTask(current, values)
      if (type === 'impact') return evaluateChange(current, context.id, values)
      if (type === 'feedback') return acceptProject(current, context.id, values.rating, values.comment)
      if (type === 'supplier') return registerSupplier(current, { ...values, submittedBy: role === 'Supplier' ? rolePeople.Supplier[0] : null })
      if (type === 'supplierPayment') return recordSupplierPayment(current, values)
      if (type === 'client') return registerClient(current, values, 'Added by staff')
      if (type === 'register') return registerClient(current, values, 'Self-registered')
      if (type === 'employee') {
        const employee = { ...values, id: nextId(current.employees, 'E'), allocation: Number(values.allocation) }
        return { ...current, employees: [employee, ...current.employees] }
      }
      if (type === 'milestone') {
        const milestone = { id: nextId(current.milestones, 'M'), projectId: context.id, title: values.title.trim(), dueDate: values.dueDate, completed: false }
        return { ...current, milestones: [milestone, ...current.milestones] }
      }
      if (type === 'issue') {
        const issue = { id: nextId(current.issues, 'I'), projectId: context.id, title: values.title.trim(), date: today(), status: 'Open' }
        return { ...current, issues: [issue, ...current.issues], projects: current.projects.map(project => project.id === context.id ? { ...project, openIssues: Number(project.openIssues || 0) + 1 } : project) }
      }
      if (type === 'change') return submitChange(current, values.projectId, values.title, values.description, person)
      if (type === 'meeting') return scheduleMeeting(current, values, `${role} (${person})`)
      if (type === 'minutes') return recordMeetingOutcome(current, context.id, values.outcomes)
      if (type === 'finalPayment') {
        const amount = Number(values.amount)
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a valid amount.')
        const payment = { id: nextId(current.finance, 'F'), projectId: values.projectId, type: values.recordType, description: values.description.trim(), amount, date: today(), status: 'Recorded' }
        return {
          ...current,
          finance: [payment, ...current.finance],
          projects: values.recordType === 'Expense' ? current.projects.map(project => project.id === values.projectId ? { ...project, spent: Number(project.spent) + amount } : project) : current.projects,
        }
      }
      throw new Error('Unknown form type.')
    }
    let next
    try {
      next = transform(db)
    } catch (error) {
      // Keep the dialog open so the user can correct the entry.
      setFormError(error.message)
      return
    }
    setDb(next)
    setModal(null)
    setFormError(null)
    if (type === 'register') {
      const client = next.clients[0]
      // Continue the demonstration as the new client so it can submit its first project request.
      setClientId(client.id)
      setRole('Client')
      setPage('dashboard')
      setNotice({ text: `Client registered: ${client.name} (${client.id}). You are now using the Client role for this company. Demonstration only: no password or login account is created.`, error: false })
    } else setNotice({ text: savedMessages[type] || 'Record saved', error: false })
  }

  function resetData() {
    if (window.confirm('Reset the local demonstration data?')) {
      setDb(expireProposals(seedData()))
      setClientId(DEFAULT_CLIENT_ID)
      go('dashboard')
      setNotice({ text: 'Demo data reset', error: false })
    }
  }

  const common = { db, role, projects, requests, tasks, changes, meetings, openModal, openProject, run }
  const activePage = navigation.find(item => item.id === page)?.label || 'Dashboard'

  return <div className="app-layout">
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <div className="brand"><strong>NovaTech Nexus</strong><small>Project management prototype</small></div>
      <nav aria-label="Main navigation">{navigation.filter(item => item.roles.includes(role)).map(item => <button key={item.id} className={page === item.id ? 'active' : ''} onClick={() => go(item.id)}>{item.label}</button>)}</nav>
      <div className="sidebar-footer"><p>Local demonstration only</p><button onClick={() => { openModal({ type: 'register' }); setMobileMenu(false) }}>Register as client</button><button onClick={resetData}>Reset sample data</button></div>
    </aside>
    {mobileMenu && <button className="menu-overlay" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}
    <div className="main-area">
      <header className="header"><div className="header-left"><button className="menu-button" onClick={() => setMobileMenu(true)} aria-label="Open menu">☰</button><span>{activePage}</span></div><div className="header-pickers"><label className="role-picker"><span>Demo role</span><select value={role} onChange={event => { setRole(event.target.value); setNotice(null) }}>{roles.map(item => <option key={item}>{item}</option>)}</select></label>{role === 'Client' && <label className="role-picker"><span>Client account</span><select value={activeClient?.id} onChange={event => { setClientId(event.target.value); setNotice(null) }}>{db.clients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}</div></header>
      <main className="content">
        {notice && <div className={`notice ${notice.error ? 'notice-error' : ''}`} role="status">{notice.text}<button aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}
        {page === 'dashboard' && role === 'Management' && <ManagementDashboard {...{ db, projects, openProject }} />}
        {page === 'dashboard' && role !== 'Management' && <Dashboard {...{ db, projects, requests, tasks, role, openProject, go }} clientName={role === 'Client' ? activeClient?.name : null} openRequests={() => { go('projects'); setProjectSection('requests') }} />}
        {page === 'projects' && (selectedProject ? <><button className="back-button" onClick={() => setProjectId(null)}>← Back to projects</button><ProjectDetail {...{ db, role, project: selectedProject, tab: detailTab, setTab: setDetailTab, openModal, run }} /></> : <ProjectsView {...common} section={projectSection} setSection={setProjectSection} />)}
        {page === 'tasks' && <TasksView {...common} />}
        {page === 'clients' && <ClientsView {...common} />}
        {page === 'employees' && <EmployeesView {...common} />}
        {page === 'suppliers' && <SuppliersView {...common} />}
        {page === 'finance' && <FinanceView {...common} />}
        {page === 'changes' && <ChangesView {...common} />}
        {page === 'meetings' && <MeetingsView {...common} />}
        {page === 'reports' && <ReportsView {...common} />}
      </main>
    </div>
    {modal && <SimpleForm modal={modal} db={db} projects={projects} error={formError} onClose={closeModal} onSave={saveForm} />}
  </div>
}
