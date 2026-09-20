import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { authorize } from '../middleware/role.middleware'
import {
  registerWalkinDonor,
  getStaffDonors,
  getStaffProfile,
  updateWalkinDonor,
  deleteWalkinDonor,
} from '../controllers/staff.controller'

const router = Router()

router.use(authenticate, authorize('STAFF'))

router.get('/profile', getStaffProfile)
router.post('/donors', registerWalkinDonor)
router.get('/donors', getStaffDonors)
router.put('/donors/:donorId', updateWalkinDonor)
router.delete('/donors/:donorId', deleteWalkinDonor)

export default router
