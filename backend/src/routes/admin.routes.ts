import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { authorize } from '../middleware/role.middleware'
import {
  getStats,
  getHospitals,
  verifyHospital,
  getUsers,
  getRequests,
  deleteHospital,
  deleteUser,
  updateUserRole,
  getStaffMembers,
  getStaffDonorRegistrations,
  getCandidateListAccessLogs,
  getRoleChangeLogs,
  searchUsers
} from '../controllers/admin.controller'

const router = Router()

router.use(authenticate, authorize('ADMIN'))

router.delete('/hospitals/:id', deleteHospital)
router.delete('/users/:id', deleteUser)
router.get('/stats', getStats)
router.get('/hospitals', getHospitals)
router.put('/hospitals/:id/verify', verifyHospital)
router.get('/users/search', searchUsers)
router.get('/users', getUsers)
router.patch('/users/:id/role', updateUserRole)
router.get('/requests', getRequests)
router.get('/staff', getStaffMembers)
router.get('/audit/staff-registrations', getStaffDonorRegistrations)
router.get('/audit/candidate-access', getCandidateListAccessLogs)
router.get('/audit/role-changes', getRoleChangeLogs)

export default router