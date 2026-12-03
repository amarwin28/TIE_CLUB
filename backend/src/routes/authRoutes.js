const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const {
  login,
  getMe,
  logout,
  requestPasswordReset,
  confirmPasswordReset,
} = require('../controllers/authController');

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  collegeId: z.union([z.number(), z.string()]).optional(),
  academicYearId: z.union([z.number(), z.string()]).optional(),
  departmentId: z.union([z.number(), z.string()]).optional(),
  sectionId: z.union([z.number(), z.string()]).optional(),
});

const resetRequestSchema = z.object({
  email: z.string().email(),
});

const resetConfirmSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8),
});

router.post('/login', validate(loginSchema), login);
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.post('/password-reset/request', validate(resetRequestSchema), requestPasswordReset);
router.post('/password-reset/confirm', validate(resetConfirmSchema), confirmPasswordReset);

module.exports = router;
