import { Router } from 'express';
import { getBundles, getBundleById } from '../controllers/bundleController.js';

const router = Router();

// Estas rutas cuelgan de /api/bundles (se monta en server.js)
router.get('/', getBundles); //            GET /api/bundles
router.get('/:bundleId', getBundleById); // GET /api/bundles/17

export default router;
