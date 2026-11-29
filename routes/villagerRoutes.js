import { Router } from 'express';
import { getVillagers, getVillagerByKey } from '../controllers/villagerController.js';

const router = Router();

// Estas rutas cuelgan de /api/villagers (se monta en server.js)
router.get('/', getVillagers); //          GET /api/villagers
router.get('/:key', getVillagerByKey); //   GET /api/villagers/Abigail

export default router;
