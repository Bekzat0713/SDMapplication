import { useEffect, useMemo, useState } from 'react'
import { roles, rolePeople, seedData } from './data/seed.js'
import { byId, nextId, today } from './lib/project.js'
import {
  acceptProject, addTask, evaluateChange, prepareProposal, recordInitialPayment,
  recordSupplierPayment, registerSupplier, submitChange, submitRequest,
} from './lib/workflow.js'
import Dashboard from './pages/SimpleDashboard.jsx'
import {
  ChangesView, ClientsView, EmployeesView, FinanceView, MeetingsView,
  ProjectDetail, ProjectsView, ReportsView, SuppliersView, TasksView,
} from './pages/SimpleViews.jsx'
import SimpleForm from './components/SimpleForm.jsx'

const DATA_KEY = 'novatech-nexus-data-v1'
const ROLE_KEY = 'novatech-nexus-role-v1'
const navigation = [
  { id: 'dashboard', label: 'Dashboard', roles },
  { id: 'clients', label: 'Clients', roles: ['Administrator', 'Project Manager'] },
  { id: 'projects', label: 'Projects', roles },
  { id: 'tasks', label: 'Tasks', roles: ['Administrator', 'Project Manager', 'Client', 'Software Engineer'] },
  { id: 'employees', label: 'Employees', roles: ['Administrator', 'Project Manager'] },
  { id: 'suppliers', label: 'Suppliers', roles: ['Administrator', 'Project Manager', 'Supplier'] },
  { id: 'finance', label: 'Finance', roles: ['Administrator', 'Project Manager', 'Finance Officer'] },
  { id: 'changes', label: 'Change Requests', roles: ['Administrator', 'Project Manager', 'Client'] },
  { id: 'meetings', label: 'Meetings', roles: ['Administrator', 'Project Manager', 'Client', 'Software Engineer', 'Supplier'] },
  { id: 'reports', label: 'Reports & Feedback', roles: ['Administrator', 'Project Manager', 'Finance Officer', 'Client'] },
]

function loadData() {
  const sample = seedData()
  try {
    const saved = JSON.parse(localStorage.getItem(DATA_KEY))
    if (!saved?.projects || !saved?.tasks) return sample
    // Add the academic workflow records to data saved by the earlier prototype.
    const addNew = (key, id) => saved[key]?.some(item => item.id === id) ? saved[key] : [...(saved[key] || []), sample[key].find(item => item.id === id)]
    return {
      ...sample, ...saved,
      requests: saved.requests || sample.requests,
      feedback: saved.feedback || [],
      issues: saved.issues || [],
      supplierPayments: saved.supplierPayments || sample.supplierPayments,
      projects: addNew('projects', 'P-106'),
      tasks: addNew('tasks', 'T-116'),
      milestones: addNew('milestones', 'M-113'),
      suppliers: (saved.suppliers || sample.suppliers).map(item => ({ ...item, status: item.status === 'Active' ? 'Approved' : item.status })),
      employees: (saved.employees || sample.employees).map(item => ({ ...sample.employees.find(seed => seed.id === item.id), ...item })),
    }
  } catch {
    return sample
  }
}

export default function App() {
  const [db, setDb] = useState(loadData)
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_KEY) || 'Administrator')
  const [page, setPage] = useState('dashboard')
  const [projectId, setProjectId] = useState(null)
  const [projectSection, setProjectSection] = useState('requests')
  const [detailTab, setDetailTab] = useState('Overview')
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const [mobileMenu, setMobileMenu] = useState(false)

  useEffect(() => { localStorage.setItem(DATA_KEY, JSON.stringify(db)) }, [db])
  useEffect(() => { localStorage.setItem(ROLE_KEY, role) }, [role])
  useEffect(() => {
    if (!navigation.find(item => item.id === page)?.roles.includes(role)) setPage('dashboard')
    setProjectId(null)
    if (role === 'Supplier') setProjectSection('projects')
  }, [role])

  const projects = useMemo(() => db.projects.filter(item => role === 'Client' ? item.clientId === 'C-101' : role === 'Supplier' ? ['P-101', 'P-103'].includes(item.id) : true), [db, role])
  const requests = db.requests.filter(item => role === 'Client' ? item.clientId === 'C-101' : role === 'Supplier' ? false : true)
  const projectIds = new Set(projects.map(item => item.id))
  const tasks = db.tasks.filter(item => projectIds.has(item.projectId) && (role !== 'Software Engineer' || item.assigneeId === 'E-102'))
  const changes = db.changes.filter(item => projectIds.has(item.projectId))
  const meetings = db.meetings.filter(item => projectIds.has(item.projectId))
  const selectedProject = byId(projects, projectId)

  function go(destination) {
    setPage(destination)
    setProjectId(null)
    if (destination === 'projects' && role === 'Supplier') setProjectSection('projects')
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

  function saveForm(context, values) {
    const type = context.type
    const success = run(current => {
      if (type === 'request') return submitRequest(current, 'C-101', values)
      if (type === 'proposal') return prepareProposal(current, context.id, values)
      if (type === 'initialPayment') return recordInitialPayment(current, context.id, values.amount)
      if (type === 'task') return addTask(current, values)
      if (type === 'impact') return evaluateChange(current, context.id, values)
      if (type === 'feedback') return acceptProject(current, context.id, values.rating, values.comment)
      if (type === 'supplier') return registerSupplier(current, { ...values, submittedBy: role === 'Supplier' ? rolePeople.Supplier[0] : null })
      if (type === 'supplierPayment') return recordSupplierPayment(current, values)
      if (type === 'client') {
        const client = { ...values, id: nextId(current.clients, 'C'), status: 'Active' }
        return { ...current, clients: [client, ...current.clients] }
      }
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
      if (type === 'change') return submitChange(current, values.projectId, values.title, values.description, rolePeople[role][0])
      if (type === 'meeting') {
        const meeting = { id: nextId(current.meetings, 'MT'), ...values }
        return { ...current, meetings: [meeting, ...current.meetings] }
      }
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
    }, 'Record saved')
    if (success) setModal(null)
  }

  function resetData() {
    if (window.confirm('Reset the local demonstration data?')) {
      setDb(seedData())
      go('dashboard')
      setNotice({ text: 'Demo data reset', error: false })
    }
  }

  const common = { db, role, projects, requests, tasks, changes, meetings, openModal: setModal, openProject, run }
  const activePage = navigation.find(item => item.id === page)?.label || 'Dashboard'

  return <div className="app-layout">
    <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
      <div className="brand"><strong>NovaTech Nexus</strong><small>Project management prototype</small></div>
      <nav aria-label="Main navigation">{navigation.filter(item => item.roles.includes(role)).map(item => <button key={item.id} className={page === item.id ? 'active' : ''} onClick={() => go(item.id)}>{item.label}</button>)}</nav>
      <div className="sidebar-footer"><p>Local demonstration only</p><button onClick={resetData}>Reset sample data</button></div>
    </aside>
    {mobileMenu && <button className="menu-overlay" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}
    <div className="main-area">
      <header className="header"><div className="header-left"><button className="menu-button" onClick={() => setMobileMenu(true)} aria-label="Open menu">☰</button><span>{activePage}</span></div><label className="role-picker"><span>Demo role</span><select value={role} onChange={event => { setRole(event.target.value); setNotice(null) }}>{roles.map(item => <option key={item}>{item}</option>)}</select></label></header>
      <main className="content">
        {notice && <div className={`notice ${notice.error ? 'notice-error' : ''}`} role="status">{notice.text}<button aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}
        {page === 'dashboard' && <Dashboard {...{ db, projects, requests, tasks, role, openProject, go }} openRequests={() => { go('projects'); setProjectSection('requests') }} />}
        {page === 'projects' && (selectedProject ? <><button className="back-button" onClick={() => setProjectId(null)}>← Back to projects</button><ProjectDetail {...{ db, role, project: selectedProject, tab: detailTab, setTab: setDetailTab, openModal: setModal, run }} /></> : <ProjectsView {...common} section={projectSection} setSection={setProjectSection} />)}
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
    {modal && <SimpleForm modal={modal} db={db} projects={projects} onClose={() => setModal(null)} onSave={saveForm} />}
  </div>
}
