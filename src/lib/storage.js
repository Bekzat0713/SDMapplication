import { seedData } from '../data/seed.js'
import { addDays, today } from './project.js'
import { expireProposals, PROPOSAL_RESPONSE_DAYS } from './workflow.js'

export const DATA_KEY = 'novatech-nexus-data-v1'
export const ROLE_KEY = 'novatech-nexus-role-v1'
export const CLIENT_KEY = 'novatech-nexus-client-v1'
export const DEFAULT_CLIENT_ID = 'C-101'

// Adds records and fields introduced by later versions to saved data. Saved values are never overwritten or removed.
export function migrateData(saved, sample = seedData(), onDate = today()) {
  if (!saved?.projects || !saved?.tasks) return sample
  // Add the academic workflow records to data saved by the earlier prototype.
  const addNew = (key, id) => saved[key]?.some(item => item.id === id) ? saved[key] : [...(saved[key] || []), sample[key].find(item => item.id === id)]
  const sampleSupplier = id => sample.suppliers.find(item => item.id === id) || {}
  const requests = saved.requests ? addNew('requests', 'R-104') : sample.requests
  return {
    ...sample, ...saved,
    // Proposals saved before deadlines existed get the standard response period from today, so none is cancelled on upgrade.
    requests: requests.map(item => item.status === 'Proposal Sent' && item.proposal && !item.proposal.responseDeadline ? { ...item, proposal: { ...item.proposal, responseDeadline: addDays(onDate, PROPOSAL_RESPONSE_DAYS) } } : item),
    meetings: (saved.meetings || sample.meetings).map(item => ({ agenda: '', outcomes: '', organiser: 'Project Manager', status: 'Scheduled', ...item })),
    feedback: saved.feedback || [],
    issues: saved.issues || [],
    supplierPayments: saved.supplierPayments || sample.supplierPayments,
    projects: addNew('projects', 'P-106'),
    tasks: addNew('tasks', 'T-116'),
    milestones: addNew('milestones', 'M-113'),
    suppliers: (saved.suppliers || sample.suppliers).map(item => {
      const { serviceDescription = '', rateAmount = null, rateUnit = '', serviceChargeRate = 0 } = sampleSupplier(item.id)
      return { serviceDescription, rateAmount, rateUnit, serviceChargeRate, ...item, status: item.status === 'Active' ? 'Approved' : item.status }
    }),
    employees: (saved.employees || sample.employees).map(item => ({ ...sample.employees.find(seed => seed.id === item.id), ...item })),
  }
}

export function loadData() {
  let saved = null
  try {
    saved = JSON.parse(localStorage.getItem(DATA_KEY))
  } catch {
    saved = null
  }
  return expireProposals(migrateData(saved))
}
