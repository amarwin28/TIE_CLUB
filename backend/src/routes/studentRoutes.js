const express = require('express');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const student = require('../controllers/studentController');

const router = express.Router();

// Every student route requires authentication + STUDENT role
// Students have read-only access to their own profile (no PUT/PATCH/DELETE profile endpoints)
router.use(authenticate, requireRole('STUDENT'));

router.get('/dashboard', student.getDashboard);
router.get('/assessments', student.listAssessments);
router.get('/assessments/:id', student.getAssessmentDetails);
router.post('/assessments/:id/submit', student.submitAssessment);
router.get('/results', student.getMyResults);
router.get('/events', student.getEvents);
router.get('/trainer', student.getMyTrainer);
router.get('/profile', student.getMyProfile);

module.exports = router;
