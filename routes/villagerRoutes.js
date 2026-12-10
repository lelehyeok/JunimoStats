import { Router } from 'express';
import { getVillagers, getVillagerByKey } from '../controllers/villagerController.js';

const router = Router();

// montado en /api/villagers desde server.js
router.get('/', getVillagers);
router.get('/:key', getVillagerByKey);

export default router;
