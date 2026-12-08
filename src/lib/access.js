import { roles } from '../data/seed.js'

// Which pages each demonstration role can open. Management is read-only and has no administrative pages.
export const navigation = [
  { id: 'dashboard', label: 'Dashboard', roles },
  { id: 'clients', label: 'Clients', roles: ['Administrator', 'Project Manager'] },
  { id: 'projects', label: 'Projects', roles },
  { id: 'tasks', label: 'Tasks', roles: ['Administrator', 'Project Manager', 'Client', 'Software Engineer'] },
  { id: 'employees', label: 'Employees', roles: ['Administrator', 'Project Manager'] },
  { id: 'suppliers', label: 'Suppliers', roles: ['Administrator', 'Project Manager', 'Supplier'] },
  { id: 'finance', label: 'Finance', roles: ['Administrator', 'Project Manager', 'Finance Officer'] },
  { id: 'changes', label: 'Change Requests', roles: ['Administrator', 'Project Manager', 'Client'] },
  { id: 'meetings', label: 'Meetings', roles: ['Administrator', 'Project Manager', 'Client', 'Software Engineer', 'Supplier'] },
  { id: 'reports', label: 'Reports & Feedback', roles: ['Administrator', 'Project Manager', 'Finance Officer', 'Client', 'Management'] },
]

export const canOpen = (role, page) => Boolean(navigation.find(item => item.id === page)?.roles.includes(role))
// Project requests and proposals are commercial records: hidden from the Supplier and Software Engineer roles.
export const seesRequests = role => !['Supplier', 'Software Engineer'].includes(role)
export const isManager = role => role === 'Administrator' || role === 'Project Manager'
export const isFinanceOfficer = role => role === 'Administrator' || role === 'Finance Officer'
