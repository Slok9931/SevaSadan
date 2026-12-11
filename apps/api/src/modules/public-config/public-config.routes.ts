import { Router } from 'express';
import { BRAND } from '@sevasadan/shared';
import { appConfig } from '../../config/app.config';
import { getEnv } from '../../config/env';

export const publicConfigRouter = Router();

/** Non-secret settings the website needs, such as the contact numbers. */
publicConfigRouter.get('/config/public', (_req, res) => {
  const { whatsappBusinessNumber, helplineNumber, supportEmail } = appConfig.contact;
  const env = getEnv();
  const { minimumAmountInr, suggestedAmountsInr } = appConfig.donation;
  res.json({
    data: {
      brand: BRAND,
      contact: { whatsappBusinessNumber, helplineNumber, supportEmail },
      donation: {
        enabled: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
        minimumAmountInr,
        suggestedAmountsInr,
      },
    },
  });
});
