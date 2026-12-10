import { Router } from 'express';
import { getCrops, getCropBySeedId } from '../controllers/cropController.js';

const router = Router();

// montado en /api/crops desde server.js
router.get('/', getCrops);
router.get('/:seedId', getCropBySeedId);

export default router;