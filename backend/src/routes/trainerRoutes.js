const express = require('express');
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const { uploadPoster } = require('../middleware/upload');
const trainer = require('../controllers/trainerController');
const trainerBatch = require('../controllers/trainerBatchController');

const router = express.Router();

router.use(authenticate, requireRole('TRAINER'));

const studentSubmissionSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  registerNumber: z.string().trim().min(2).max(50),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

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

// Upgraded Trainer Batch Management, Student Submissions, Notifications & Exports
router.get('/batches', trainerBatch.listMyBatches);
router.get('/batches/:batchId', trainerBatch.getMyBatchDetails);
router.post('/batches/:batchId/students/submit', validate(studentSubmissionSchema), trainerBatch.submitStudentToBatch);
router.get('/batches/:batchId/export/xlsx', trainerBatch.exportMyBatchStudentsXlsx);

router.get('/pending-submissions', trainerBatch.listMyPendingSubmissions);
router.put('/pending-submissions/:id/resubmit', validate(studentSubmissionSchema), trainerBatch.resubmitRejectedStudent);

router.get('/students/:studentId/profile', trainerBatch.getMyStudentProfile);
router.put('/students/:studentId', trainerBatch.updatePermittedStudent);
router.get('/students/:studentId/pdf', trainerBatch.downloadMyStudentPdf);

router.get('/notifications', trainerBatch.listMyNotifications);
router.patch('/notifications/read-all', trainerBatch.markAllNotificationsRead);
router.patch('/notifications/:id/read', trainerBatch.markNotificationRead);

module.exports = router;
