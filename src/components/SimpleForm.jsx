import { Button, FormField } from './SimpleUI.jsx'
import { byId, today } from '../lib/project.js'

const titles = {
  request: 'Submit project request', proposal: 'Prepare proposal', initialPayment: 'Record initial payment',
  client: 'Add client', employee: 'Add employee', supplier: 'Register supplier', supplierPayment: 'Record supplier payment',
  task: 'Assign task', milestone: 'Add milestone', change: 'Submit change request', impact: 'Evaluate change impact',
  meeting: 'Schedule meeting', feedback: 'Accept project and give feedback', finalPayment: 'Record project payment or expense', issue: 'Report issue',
}

export default function SimpleForm({ modal, db, projects, onClose, onSave }) {
  const type = modal.type
  const projectOptions = <><option value="">Choose a project</option>{projects.filter(project => project.status === 'Active').map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</>
  const request = byId(db.requests, modal.id)
  const project = byId(db.projects, modal.id)
  const change = byId(db.changes, modal.id)

  function submit(event) {
    event.preventDefault()
    onSave(modal, Object.fromEntries(new FormData(event.currentTarget)))
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={titles[type]}>
      <div className="modal-header"><h2>{titles[type]}</h2><button className="close-button" onClick={onClose} aria-label="Close">×</button></div>
      <form onSubmit={submit}>
        <div className="form-body">
          {type === 'request' && <>
            <FormField label="Project title" name="title" />
            <FormField label="Requirements and objectives" name="requirements" type="textarea" />
            <div className="form-row"><FormField label="Estimated budget (RM)" name="estimatedBudget" type="number" min="1" /><FormField label="Expected completion" name="expectedDate" type="date" min={today()} /></div>
          </>}
          {type === 'proposal' && <>
            <p className="form-context">Request: {request?.title}</p>
            <div className="form-row"><FormField label="Proposed cost (RM)" name="cost" type="number" min="1" /><FormField label="Target completion" name="dueDate" type="date" min={today()} defaultValue={request?.expectedDate} /></div>
            <FormField label="Deliverables" name="deliverables" type="textarea" />
            <FormField label="Terms" name="terms" type="textarea" defaultValue="Initial payment required before project confirmation." />
          </>}
          {type === 'initialPayment' && <><p className="form-context">Approved proposal: {request?.title} · RM {request?.proposal?.cost?.toLocaleString()}</p><FormField label="Initial payment amount (RM)" name="amount" type="number" min="1" max={request?.proposal?.cost} /></>}
          {type === 'client' && <><FormField label="Company name" name="name" /><div className="form-row"><FormField label="Industry" name="industry" /><FormField label="Contact person" name="contact" /></div><div className="form-row"><FormField label="Email" name="email" type="email" /><FormField label="Phone" name="phone" /></div></>}
          {type === 'employee' && <><FormField label="Employee name" name="name" /><div className="form-row"><FormField label="Job role" name="role" /><FormField label="Department" name="department" /></div><FormField label="Skills" name="skills" /><div className="form-row"><FormField label="Availability" name="availability"><option>Available</option><option>Limited</option><option>Unavailable</option></FormField><FormField label="Allocation (%)" name="allocation" type="number" min="0" max="100" defaultValue="0" /></div><FormField label="Email" name="email" type="email" /></>}
          {type === 'supplier' && <><FormField label="Supplier name" name="name" /><FormField label="Service" name="category" /><div className="form-row"><FormField label="Contact person" name="contact" defaultValue="Ethan Price" /><FormField label="Email" name="email" type="email" /></div><p className="form-context">New suppliers are submitted for approval.</p></>}
          {type === 'supplierPayment' && <><FormField label="Supplier" name="supplierId"><option value="">Choose supplier</option>{db.suppliers.filter(supplier => supplier.status === 'Approved').map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</FormField><div className="form-row"><FormField label="Statement month" name="month" type="month" defaultValue={today().slice(0, 7)} /><FormField label="Amount (RM)" name="amount" type="number" min="1" /></div><FormField label="Description" name="description" /></>}
          {type === 'task' && <><FormField label="Task title" name="title" /><FormField label="Project" name="projectId" defaultValue={modal.projectId}>{projectOptions}</FormField><div className="form-row"><FormField label="Employee" name="assigneeId"><option value="">Choose employee</option>{db.employees.filter(employee => employee.availability !== 'Unavailable').map(employee => <option key={employee.id} value={employee.id}>{employee.name} · {employee.availability || 'Available'}</option>)}</FormField><FormField label="Due date" name="dueDate" type="date" /></div><FormField label="Priority" name="priority"><option>Medium</option><option>Low</option><option>High</option></FormField></>}
          {type === 'milestone' && <><FormField label="Milestone name" name="title" /><FormField label="Due date" name="dueDate" type="date" /><p className="form-context">Project: {project?.name}</p></>}
          {type === 'issue' && <><p className="form-context">Project: {project?.name}</p><FormField label="Issue summary" name="title" /></>}
          {type === 'change' && <><FormField label="Project" name="projectId" defaultValue={modal.projectId}>{projectOptions}</FormField><FormField label="Requested change" name="title" /><FormField label="Reason and details" name="description" type="textarea" /></>}
          {type === 'impact' && <><p className="form-context">Change: {change?.title}</p><FormField label="Additional cost (RM)" name="estimatedCost" type="number" min="1" /><div className="form-row"><FormField label="Additional days" name="additionalDays" type="number" min="0" /><FormField label="Employees required" name="resources" type="number" min="1" /></div><p className="form-context">The client must approve this estimate before extra work begins.</p></>}
          {type === 'meeting' && <><FormField label="Meeting title" name="title" /><FormField label="Project" name="projectId">{projectOptions}</FormField><div className="form-row"><FormField label="Date" name="date" type="date" min={today()} /><FormField label="Time" name="time" type="time" defaultValue="10:00" /></div><FormField label="Attendees" name="attendees" /></>}
          {type === 'feedback' && <><p className="form-context">Completed project: {project?.name}</p><FormField label="Rating" name="rating"><option value="">Choose rating</option>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value} / 5</option>)}</FormField><FormField label="Feedback" name="comment" type="textarea" /></>}
          {type === 'finalPayment' && <><FormField label="Project" name="projectId"><option value="">Choose project</option>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</FormField><div className="form-row"><FormField label="Record type" name="recordType"><option>Final Payment</option><option>Expense</option></FormField><FormField label="Amount (RM)" name="amount" type="number" min="1" /></div><FormField label="Description" name="description" /></>}
        </div>
        <div className="modal-actions"><Button secondary onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></div>
      </form>
    </div>
  </div>
}
