const express = require('express');
const { z } = require('zod');
const rateLimit = require('express-rate-limit');
const { validate } = require('../middleware/validate');
const { getEventInfo, registerParticipant } = require('../controllers/thinkathonController');

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many registration attempts. Please try again later.',
  },
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full Name must be at least 2 characters.').max(150),
  institution: z.string().trim().min(2, 'Institution / College is required.').max(255),
  city: z.string().trim().min(2, 'City is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  phone: z
    .string()
    .trim()
    .refine((val) => {
      const digits = val.replace(/[\s\-().+]/g, '');
      return /^\d{10,15}$/.test(digits);
    }, 'Please enter a valid 10 to 15 digit phone number.'),
  participantType: z.enum(['Student', 'Faculty', 'Other'], {
    errorMap: () => ({ message: 'Participant Type must be Student, Faculty, or Other.' }),
  }),
});

router.get('/event', getEventInfo);
router.post('/register', registerLimiter, validate(registerSchema), registerParticipant);

module.exports = router;
