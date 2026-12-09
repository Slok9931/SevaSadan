import { Router } from 'express';
import { BRAND } from '@sevasadan/shared';
import { appConfig } from '../../config/app.config';

export const publicConfigRouter = Router();

/** Non-secret settings the website needs, such as the contact numbers. */
publicConfigRouter.get('/config/public', (_req, res) => {
  const { whatsappBusinessNumber, helplineNumber, supportEmail } = appConfig.contact;
  res.json({
    data: {
      brand: BRAND,
      contact: { whatsappBusinessNumber, helplineNumber, supportEmail },
    },
  });
});
