import { Router } from 'express';
import {
  createFarm,
  getFarmByToken,
  updateFarmByToken,
  deleteFarmByToken,
} from '../controllers/farmController.js';

const router = Router();

// Estas rutas cuelgan de /api/farms (se monta en server.js)
router.post('/', createFarm); //                      POST   /api/farms
router.get('/:accessToken', getFarmByToken); //       GET    /api/farms/:accessToken
router.put('/:accessToken', updateFarmByToken); //    PUT    /api/farms/:accessToken
router.delete('/:accessToken', deleteFarmByToken); // DELETE /api/farms/:accessToken

export default router;