import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authSessionResponseSchema } from '@sevasadan/shared';
import { buildTestApp } from './helpers';

const csrf = { 'X-Requested-With': 'sevasadan' };
const DESK = 'desk-credential-0000000000';
const STRANGER = 'stranger-credential-00000000';

describe('staff sign-in', () => {
  it('signs in a listed Google account and sets an httpOnly refresh cookie', async () => {
    const { app } = buildTestApp();
    const response = await request(app).post('/api/v1/auth/google').send({ credential: DESK });

    expect(response.status).toBe(200);
    expect(authSessionResponseSchema.parse(response.body).data.user.role).toBe('RECEPTIONIST');
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toContain('sevasadan_rt=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/v1/auth');
  });

  it('refuses an account that is not in the staff list', async () => {
    const { app } = buildTestApp();
    const response = await request(app).post('/api/v1/auth/google').send({ credential: STRANGER });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects a malformed request body with field details', async () => {
    const { app } = buildTestApp();
    const response = await request(app).post('/api/v1/auth/google').send({});
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('session lifecycle', () => {
  it('refreshes with the cookie, rotates it, and ends the session on logout', async () => {
    const { app } = buildTestApp();
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/google').send({ credential: DESK }).expect(200);

    await agent.post('/api/v1/auth/refresh').expect(403); // the CSRF header is required
    const refreshed = await agent.post('/api/v1/auth/refresh').set(csrf).expect(200);
    const token = refreshed.body.data.accessToken as string;

    const me = await agent
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(me.body.data.name).toBe('Desk');

    await agent.post('/api/v1/auth/logout').set(csrf).expect(204);
    await agent.post('/api/v1/auth/refresh').set(csrf).expect(401);
  });

  it('requires a valid bearer token for /me', async () => {
    const { app } = buildTestApp();
    await request(app).get('/api/v1/auth/me').expect(401);
    await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-token')
      .expect(401);
  });
});

describe('pilgrim sign-in', () => {
  it('emails a code, then signs the pilgrim in with it', async () => {
    const { app, emailSender } = buildTestApp();
    const details = { name: 'Ramesh Kumar', phone: '98765 43210', email: 'Ramesh@Example.com' };

    const sent = await request(app).post('/api/v1/auth/pilgrim/code').send(details).expect(200);
    expect(sent.body.data.expiresInSeconds).toBe(600);
    expect(emailSender.sent[0]!.to).toBe('ramesh@example.com');

    const wrong = await request(app)
      .post('/api/v1/auth/pilgrim/verify')
      .send({ email: 'ramesh@example.com', code: '000000' });
    expect(wrong.status).toBe(400);

    const verified = await request(app)
      .post('/api/v1/auth/pilgrim/verify')
      .send({ email: 'ramesh@example.com', code: '123456' })
      .expect(200);
    expect(verified.body.data.user).toMatchObject({
      role: 'PILGRIM',
      phone: '+919876543210',
      phoneVerified: false,
    });
  });

  it('validates the phone number and email format', async () => {
    const { app } = buildTestApp();
    const response = await request(app)
      .post('/api/v1/auth/pilgrim/code')
      .send({ name: 'Ramesh', phone: '12345', email: 'nope' });
    expect(response.status).toBe(422);
  });
});
