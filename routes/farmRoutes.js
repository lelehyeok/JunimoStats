import { Router } from 'express';
import {
  createFarm,
  getFarmByToken,
  updateFarmByToken,
  deleteFarmByToken,
} from '../controllers/farmController.js';

const router = Router();

// montado en /api/farms desde server.js
router.post('/', createFarm);
router.get('/:accessToken', getFarmByToken);
router.put('/:accessToken', updateFarmByToken);
router.delete('/:accessToken', deleteFarmByToken);

export default router;