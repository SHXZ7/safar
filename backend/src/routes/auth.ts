import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { bearerToken, authenticatedUser } from '../utils/auth-session.js';
import { AuthService } from '../services/auth-service.js';

const phoneRequestSchema = z.object({
  phone: z.string().regex(/^(?:\+?91)?[6-9]\d{9}$/, 'Valid Indian mobile number required'),
});

const phoneVerifySchema = z.object({
  phone: z.string().regex(/^(?:\+?91)?[6-9]\d{9}$/, 'Valid Indian mobile number required'),
  code: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

const emailAuthSchema = z.object({
  email: z.string().email('Valid email address required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
const emailOtpVerifySchema = z.object({
  email: z.string().email('Valid email address required'),
  code: z.string().regex(/^\d{6,8}$/, 'Enter the verification code from your email.'),
});
const emailOtpResendSchema = z.object({
  email: z.string().email('Valid email address required'),
});

export async function authRoutes(fastify: FastifyInstance) {
  fastify.get('/api/auth/session', async (request, reply) => {
    const user = await authenticatedUser(request);
    return user ? { success: true, user } : reply.code(401).send({ success: false, error: 'Please log in again.' });
  });
  fastify.post('/api/auth/session/refresh', async (request, reply) => {
    const parsed = z.object({ refreshToken: z.string().min(1).max(10000) }).safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ success: false, error: 'Refresh token required' });
    const result = await AuthService.refreshSession(parsed.data.refreshToken);
    return reply.code(result.success ? 200 : 401).send(result);
  });
  fastify.post('/api/auth/logout', async (request, reply) => {
    const token = bearerToken(request);
    if (!token) return reply.code(401).send({ success: false, error: 'Login required' });
    const success = await AuthService.logout(token);
    return reply.code(success ? 200 : 503).send({ success, ...(success ? {} : { error: 'Could not revoke the server session. Please retry.' }) });
  });
  // 1. Send Phone OTP
  fastify.post('/api/auth/phone/send-otp', async (request, reply) => {
    const parse = phoneRequestSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ success: false, error: parse.error.errors[0].message });
    }

    try {
      const result = await AuthService.requestPhoneOtp(parse.data.phone);
      return reply.code(result.success ? 200 : 400).send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });

  // 2. Verify Phone OTP
  fastify.post('/api/auth/phone/verify-otp', async (request, reply) => {
    const parse = phoneVerifySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ success: false, error: parse.error.errors[0].message });
    }

    try {
      const result = await AuthService.verifyPhoneOtp(parse.data.phone, parse.data.code);
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });

  // 3. Email Signup
  fastify.post('/api/auth/email/signup', async (request, reply) => {
    const parse = emailAuthSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ success: false, error: parse.error.errors[0].message });
    }

    try {
      const result = await AuthService.signupWithEmail(parse.data.email, parse.data.password);
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });

  fastify.post('/api/auth/email/verify-otp', async (request, reply) => {
    const parse = emailOtpVerifySchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ success: false, error: parse.error.errors[0].message });

    try {
      const result = await AuthService.verifyEmailSignupOtp(parse.data.email, parse.data.code);
      if (!result.success) return reply.status(400).send(result);
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });

  fastify.post('/api/auth/email/resend-otp', async (request, reply) => {
    const parse = emailOtpResendSchema.safeParse(request.body);
    if (!parse.success) return reply.status(400).send({ success: false, error: parse.error.errors[0].message });

    try {
      const result = await AuthService.resendEmailSignupOtp(parse.data.email);
      if (!result.success) return reply.status(400).send(result);
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });

  // 4. Email Login
  fastify.post('/api/auth/email/login', async (request, reply) => {
    const parse = emailAuthSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ success: false, error: parse.error.errors[0].message });
    }

    try {
      const result = await AuthService.loginWithEmail(parse.data.email, parse.data.password);
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: err.message || 'Server error' });
    }
  });
}

