import { byId, formatDate, isOverdue, projectHealth, projectProgress } from '../lib/project.js'
import { seesRequests } from '../lib/access.js'
import { Button, DataTable, PageTitle, Panel, Status } from '../components/SimpleUI.jsx'

export default function Dashboard({ db, projects, requests, tasks, role, clientName, openProject, openRequests, go }) {
  const active = projects.filter(project => project.status === 'Active')
  const delayed = active.filter(project => projectHealth(db, project).label === 'Delayed')
  const pendingRequests = requests.filter(request => !['Confirmed', 'Cancelled'].includes(request.status))
  const overdue = tasks.filter(task => isOverdue(task.dueDate, task.status === 'Done'))

  return <>
    <PageTitle title="Dashboard" description={clientName ? `Summary for ${clientName}.` : 'Summary of current project work and pending actions.'} />
    <div className="summary-grid">
      <div><span>Active projects</span><strong>{active.length}</strong></div>
      <div><span>Delayed projects</span><strong>{delayed.length}</strong></div>
      <div><span>Open requests</span><strong>{pendingRequests.length}</strong></div>
      <div><span>Overdue tasks</span><strong>{overdue.length}</strong></div>
    </div>
    <Panel title="Projects" action={<Button secondary onClick={() => go('projects')}>View all</Button>}>
      <DataTable rows={projects.slice(0, 5)} columns={[
        { key: 'name', label: 'Project', render: project => <button className="link-button" onClick={() => openProject(project.id)}>{project.name}</button> },
        { key: 'code', label: 'Reference' },
        { key: 'client', label: 'Client', render: project => byId(db.clients, project.clientId)?.name },
        { key: 'progress', label: 'Progress', render: project => `${projectProgress(db, project)}%` },
        { key: 'health', label: 'Health', render: project => <Status>{project.status === 'Completed' ? 'Completed' : projectHealth(db, project).label}</Status> },
      ]} />
    </Panel>
    {seesRequests(role) && <Panel title="Project requests" action={<Button secondary onClick={openRequests}>View requests</Button>}>
      <DataTable rows={pendingRequests.slice(0, 4)} empty="No open project requests." columns={[
        { key: 'title', label: 'Request' },
        { key: 'client', label: 'Client', render: request => byId(db.clients, request.clientId)?.name },
        { key: 'expectedDate', label: 'Expected date', render: request => formatDate(request.expectedDate) },
        { key: 'status', label: 'Stage', render: request => <Status>{request.status}</Status> },
      ]} />
    </Panel>}
    <p className="demo-hint">Demo role: {role}. Use the header to switch roles and follow the project workflow.</p>
  </>
}
