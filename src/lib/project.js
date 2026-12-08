export const today = () => {
  const value = new Date()
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
export const isOverdue = (date, completed = false) => !completed && Boolean(date) && date < today()
export const formatDate = (date, options = { day: 'numeric', month: 'short', year: 'numeric' }) => date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-SG', options) : '—'
export const money = (amount) => new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 }).format(Number(amount) || 0)
export const byId = (items, id) => items.find((item) => item.id === id)
export const projectName = (db, id) => byId(db.projects, id)?.name || 'Unknown project'
export const projectTasks = (db, id) => db.tasks.filter((item) => item.projectId === id)
export const projectMilestones = (db, id) => db.milestones.filter((item) => item.projectId === id)

export function projectProgress(db, project) {
  if (project.status === 'Completed') return 100
  const tasks = projectTasks(db, project.id)
  const milestones = projectMilestones(db, project.id)
  const taskScore = tasks.length ? tasks.filter((task) => task.status === 'Done').length / tasks.length : 0
  const milestoneScore = milestones.length ? milestones.filter((milestone) => milestone.completed).length / milestones.length : 0
  if (!tasks.length && !milestones.length) return 0
  if (!tasks.length) return Math.round(milestoneScore * 100)
  if (!milestones.length) return Math.round(taskScore * 100)
  return Math.round((taskScore * 0.7 + milestoneScore * 0.3) * 100)
}

export function projectHealth(db, project) {
  if (project.status === 'Completed') return { label: 'On Track', reason: 'Project completed' }
  const tasks = projectTasks(db, project.id)
  const milestones = projectMilestones(db, project.id)
  const overdueTasks = tasks.filter((task) => isOverdue(task.dueDate, task.status === 'Done')).length
  const overdueMilestones = milestones.filter((milestone) => isOverdue(milestone.dueDate, milestone.completed)).length
  const issues = Number(project.openIssues) || 0
  if (isOverdue(project.dueDate)) return { label: 'Delayed', reason: 'Project completion date has passed' }
  if (overdueTasks + overdueMilestones >= 2 || (overdueTasks + overdueMilestones > 0 && issues >= 2)) return { label: 'Delayed', reason: `${overdueTasks + overdueMilestones} overdue activities and ${issues} open issues` }
  const horizon = new Date()
  horizon.setDate(horizon.getDate() + 14)
  const horizonDate = `${horizon.getFullYear()}-${String(horizon.getMonth() + 1).padStart(2, '0')}-${String(horizon.getDate()).padStart(2, '0')}`
  if (overdueTasks + overdueMilestones > 0 || issues >= 2) return { label: 'At Risk', reason: `${overdueTasks + overdueMilestones} overdue activities and ${issues} open issues` }
  if (projectProgress(db, project) < 25 && project.dueDate <= horizonDate) return { label: 'At Risk', reason: 'Low completion with a due date within 14 days' }
  return { label: 'On Track', reason: 'Tasks and milestones are progressing on schedule' }
}

export const nextId = (items, prefix) => `${prefix}-${Math.max(100, ...items.map((item) => Number(item.id.split('-')[1]) || 0)) + 1}`

export function addDays(date, days) {
  const value = new Date(`${date}T12:00:00`)
  value.setDate(value.getDate() + days)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
