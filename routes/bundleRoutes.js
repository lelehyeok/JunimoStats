import { Router } from 'express';
import { getBundles, getBundleById } from '../controllers/bundleController.js';

const router = Router();

// montado en /api/bundles desde server.js
router.get('/', getBundles);
router.get('/:bundleId', getBundleById);

export default router;
