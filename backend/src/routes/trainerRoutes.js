const express = require('express');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { uploadPoster } = require('../middleware/upload');
const trainer = require('../controllers/trainerController');

const router = express.Router();

router.use(authenticate, requireRole('TRAINER'));

router.get('/dashboard', trainer.getDashboard);
router.get('/assignments', trainer.getMyAssignments);
router.get('/students', trainer.getMyStudents);
router.get('/events', trainer.listEvents);
router.post('/events', trainer.createOrSubmitEvent);
router.post('/posters', uploadPoster.single('poster'), trainer.uploadEventPoster);
router.get('/assessments', trainer.listAssessments);
router.post('/assessments', trainer.createAssessment);
router.get('/submissions', trainer.listSubmissions);
router.post('/submissions/:submissionId/evaluate', trainer.evaluateSubmission);
router.post('/remarks', trainer.addRemark);

module.exports = router;
