const express = require('express');
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const { uploadPoster } = require('../middleware/upload');
const admin = require('../controllers/adminController');
const thinkathon = require('../controllers/thinkathonController');
const batchMgmt = require('../controllers/batchManagementController');

const router = express.Router();

// Every admin route requires authentication + ADMIN role
router.use(authenticate, requireRole('ADMIN'));

const collegeSchema = z.object({
  name: z.string().min(2).max(255),
  code: z.string().min(2).max(40),
  address: z.string().min(3),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(100),
  contactEmail: z.string().email().optional().or(z.literal('')),
  contactPhone: z.string().optional(),
});

const trainerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(150),
  designation: z.string().min(2).max(150),
  expertise: z.string().min(2).max(255),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  phone: z.string().optional(),
});

const assignmentSchema = z.object({
  collegeId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  departmentId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  trainerId: z.coerce.number().int().positive(),
});

const studentSchema = z.object({
  studentCode: z.string().min(2).max(50),
  fullName: z.string().min(2).max(150),
  email: z.string().email(),
  password: z.string().min(6),
  collegeId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  departmentId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
  phone: z.string().optional(),
});

router.get('/dashboard', admin.getDashboard);

router.get('/colleges', admin.listColleges);
router.post('/colleges', validate(collegeSchema), admin.createCollege);
router.put('/colleges/:id', admin.updateCollege);
router.delete('/colleges/:id', admin.deleteCollege);

router.get('/trainers', admin.listTrainers);
router.post('/trainers', validate(trainerSchema), admin.createTrainer);
router.put('/trainers/:id', admin.updateTrainer);
router.delete('/trainers/:id', admin.deleteTrainer);

router.get('/assignments', admin.listAssignments);
router.post('/assignments', validate(assignmentSchema), admin.createAssignment);
router.delete('/assignments/:id', admin.deleteAssignment);

router.get('/students', admin.listStudents);
router.post('/students', validate(studentSchema), admin.createStudent);
router.put('/students/:id', admin.updateStudent);
router.delete('/students/:id', admin.deleteStudent);

router.get('/events', admin.listEvents);
router.post('/events', admin.createEvent);
router.patch('/events/:id/status', admin.updateEventStatus);
router.delete('/events/:id', admin.deleteEvent);

router.get('/posters', admin.listPosters);
router.post('/posters', uploadPoster.single('poster'), admin.createPoster);
router.delete('/posters/:id', admin.deletePoster);

router.get('/assessments', admin.listAssessments);
router.patch('/assessments/:id/review', admin.reviewAssessment);

router.get('/results', admin.listResults);
router.get('/audit-logs', admin.listAuditLogs);
router.get('/notifications', admin.listNotifications);

// Thinkathon Registration Management (Admin Only)
router.get('/thinkathon/overview', thinkathon.getAdminOverview);
router.get('/thinkathon/registrations', thinkathon.listAdminRegistrations);
router.get('/thinkathon/registrations/export', thinkathon.exportRegistrationsCsv);
router.get('/thinkathon/registrations/export/xlsx', batchMgmt.exportEventRegistrationsXlsx);
router.patch('/thinkathon/registrations/:id/status', thinkathon.updateRegistrationStatus);

// Upgraded Trainer Profiles, Batches, Batch Assignments, Pending Approvals & Exports
const batchSchema = z.object({
  batchName: z.string().trim().min(2).max(150),
  batchCode: z.string().trim().min(2).max(60),
  collegeId: z.coerce.number().int().positive(),
  departmentId: z.coerce.number().int().positive(),
  academicYearId: z.coerce.number().int().positive(),
  sectionId: z.coerce.number().int().positive(),
});

const batchAssignSchema = z.object({
  trainerId: z.coerce.number().int().positive(),
  batchId: z.coerce.number().int().positive(),
  adminMessage: z.string().max(1000).optional(),
});

router.get('/trainers/export/xlsx', batchMgmt.exportAdminTrainersXlsx);
router.get('/trainers/:id/profile', batchMgmt.getTrainerProfile);

router.get('/batches', batchMgmt.listBatches);
router.post('/batches', validate(batchSchema), batchMgmt.createBatch);
router.get('/batches/:id', batchMgmt.getBatchDetails);
router.put('/batches/:id', batchMgmt.updateBatch);

router.get('/batch-assignments', batchMgmt.listBatchAssignments);
router.get('/batch-assignments/history', batchMgmt.listAssignmentHistory);
router.post('/batch-assignments', validate(batchAssignSchema), batchMgmt.createBatchAssignment);
router.put('/batch-assignments/:id', batchMgmt.updateOrReassignBatchAssignment);
router.delete('/batch-assignments/:id', batchMgmt.removeBatchAssignment);

router.get('/pending-students', batchMgmt.listPendingStudentSubmissions);
router.post('/pending-students/:id/approve', batchMgmt.approvePendingStudent);
router.post('/pending-students/:id/reject', batchMgmt.rejectPendingStudent);

router.get('/students/export/xlsx', batchMgmt.exportAdminStudentsXlsx);
router.get('/students/:id/profile', batchMgmt.getAdminStudentProfile);
router.get('/students/:id/pdf', batchMgmt.downloadAdminStudentPdf);

module.exports = router;
