import { Router } from 'express';
import { optionalAuth, requirePurchaser } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/error.js';
import { validateBody } from '../middleware/validate.js';
import { verifyApplePurchase } from '../services/billing-apple.js';
import { verifyGooglePurchase } from '../services/billing-google.js';
import { grantEntitlement } from '../services/entitlement.js';
import { billingSchema, type BillingInput } from '../types.js';

export const billingRouter = Router();

const verifyAndGrant = asyncRoute(async (req, res) => {
  const input = req.validatedBody as BillingInput;
  const verified =
    input.platform === 'android' ? await verifyGooglePurchase(input) : await verifyApplePurchase(input);
  const entitlement = await grantEntitlement(req.auth!.userId!, verified);
  res.json({ entitlement });
});

billingRouter.post('/billing/verify', optionalAuth, requirePurchaser, validateBody(billingSchema), verifyAndGrant);
billingRouter.post('/billing/restore', optionalAuth, requirePurchaser, validateBody(billingSchema), verifyAndGrant);
