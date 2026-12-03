const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const {
  getHomepageData,
  getAcademicOptions,
  submitContactInquiry,
} = require('../controllers/publicController');

const router = express.Router();

const contactSchema = z.object({
  fullName: z.string().min(2).max(150),
  email: z.string().email().max(255),
  message: z.string().min(5).max(2000),
});

router.get('/homepage', getHomepageData);
router.get('/academic-options', getAcademicOptions);
router.post('/contact', validate(contactSchema), submitContactInquiry);

module.exports = router;
