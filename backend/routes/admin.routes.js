import { Router } from 'express';
import {
  approveUserAccountRequest,
  archiveUserAccount,
  getAllUserAccounts,
  getAccountRequestsQueue,
  rejectUserAccountRequest,
  requireAdministrator,
  requestUserRemoval,
  searchUser,
  updateUserProfile,
} from '../controllers/SmartChildrenMain.js';

const router = Router();

router.use(requireAdministrator);
router.get('/account-requests', getAccountRequestsQueue);
router.post('/account-requests/approve', approveUserAccountRequest);
router.post('/account-requests/reject', rejectUserAccountRequest);
router.get('/accounts', getAllUserAccounts);
router.get('/accounts/search', searchUser);
router.post('/accounts/:username/removal-requests', requestUserRemoval);
router.patch('/accounts/:username/archive', archiveUserAccount);
router.patch('/accounts/:username/profile', updateUserProfile);

export default router;