const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

function styleHeaderRow(row) {
  row.font = { bold: true, color: { argb: 'FFF0EEE8' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF242424' },
  };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 24;
}

/**
 * Build .xlsx workbook buffer for Students (Admin or Trainer-scoped).
 * Never includes passwords, password hashes, or tokens.
 */
async function buildStudentsWorkbook(rows, { sheetName = 'Approved Students' } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TIE CLUB Platform';
  const ws = wb.addWorksheet(sheetName.slice(0, 31));

  ws.columns = [
    { header: 'Student ID', key: 'id', width: 12 },
    { header: 'Student Name', key: 'full_name', width: 24 },
    { header: 'Register Number', key: 'student_code', width: 18 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'College', key: 'college_name', width: 32 },
    { header: 'Department', key: 'department_name', width: 26 },
    { header: 'Academic Year', key: 'academic_year_label', width: 16 },
    { header: 'Section', key: 'section_label', width: 10 },
    { header: 'Batch', key: 'batch_name', width: 24 },
    { header: 'Trainer', key: 'trainer_name', width: 22 },
    { header: 'Student Status', key: 'account_status', width: 16 },
  ];

  styleHeaderRow(ws.getRow(1));

  for (const r of rows) {
    ws.addRow({
      id: r.id,
      full_name: r.full_name,
      student_code: r.student_code,
      email: r.email,
      phone: r.phone || '',
      college_name: r.college_name,
      department_name: r.department_name || r.department_code,
      academic_year_label: r.academic_year_label,
      section_label: r.section_label,
      batch_name: r.batch_name || '-',
      trainer_name: r.trainer_name || 'Unassigned',
      account_status: r.account_status,
    });
  }

  return wb.xlsx.writeBuffer();
}

/**
 * Build multi-sheet .xlsx workbook for Trainers and their Batch/College/Section Assignments.
 */
async function buildTrainersWorkbook({ trainers, assignments }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TIE CLUB Platform';

  const wsTrainers = wb.addWorksheet('Trainers');
  wsTrainers.columns = [
    { header: 'Trainer ID', key: 'id', width: 12 },
    { header: 'Full Name', key: 'full_name', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'Designation', key: 'designation', width: 26 },
    { header: 'Expertise', key: 'expertise', width: 30 },
    { header: 'Experience (Yrs)', key: 'experience_years', width: 16 },
    { header: 'Assigned Batches', key: 'batch_count', width: 16 },
    { header: 'Total Students', key: 'student_count', width: 16 },
    { header: 'Status', key: 'status', width: 12 },
  ];
  styleHeaderRow(wsTrainers.getRow(1));
  for (const t of trainers) {
    wsTrainers.addRow({
      id: t.id,
      full_name: t.full_name,
      email: t.email,
      phone: t.phone || '',
      designation: t.designation,
      expertise: t.expertise,
      experience_years: t.experience_years,
      batch_count: Number(t.batch_count || 0),
      student_count: Number(t.student_count || 0),
      status: t.status,
    });
  }

  const wsAssign = wb.addWorksheet('Batch Assignments');
  wsAssign.columns = [
    { header: 'Assignment ID', key: 'id', width: 14 },
    { header: 'Trainer Name', key: 'trainer_name', width: 22 },
    { header: 'Trainer Email', key: 'trainer_email', width: 26 },
    { header: 'Batch Name', key: 'batch_name', width: 24 },
    { header: 'Batch Code', key: 'batch_code', width: 16 },
    { header: 'College', key: 'college_name', width: 32 },
    { header: 'Department', key: 'department_name', width: 24 },
    { header: 'Academic Year', key: 'academic_year_label', width: 16 },
    { header: 'Section', key: 'section_label', width: 10 },
    { header: 'Students in Batch', key: 'student_count', width: 16 },
    { header: 'Status', key: 'status', width: 12 },
  ];
  styleHeaderRow(wsAssign.getRow(1));
  for (const a of assignments) {
    wsAssign.addRow({
      id: a.id,
      trainer_name: a.trainer_name,
      trainer_email: a.trainer_email,
      batch_name: a.batch_name,
      batch_code: a.batch_code,
      college_name: a.college_name,
      department_name: a.department_name,
      academic_year_label: a.academic_year_label,
      section_label: a.section_label,
      student_count: Number(a.student_count || 0),
      status: a.status,
    });
  }

  return wb.xlsx.writeBuffer();
}

/**
 * Build .xlsx workbook for Event Registrations (Thinkathon & Platform Events).
 */
async function buildEventRegistrationsWorkbook(rows, { sheetName = 'Event Registrations' } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TIE CLUB Platform';
  const ws = wb.addWorksheet(sheetName.slice(0, 31));

  ws.columns = [
    { header: 'Registration ID', key: 'registration_reference', width: 20 },
    { header: 'Participant Name', key: 'full_name', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Phone', key: 'phone', width: 16 },
    { header: 'College / Institution', key: 'institution', width: 32 },
    { header: 'City', key: 'city', width: 18 },
    { header: 'Participant Type', key: 'participant_type', width: 16 },
    { header: 'Event Name', key: 'event_name', width: 26 },
    { header: 'Registration Date', key: 'created_at', width: 22 },
    { header: 'Registration Status', key: 'status', width: 18 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const r of rows) {
    ws.addRow({
      registration_reference: r.registration_reference || `EVT-${r.id}`,
      full_name: r.full_name,
      email: r.email,
      phone: r.phone || '',
      institution: r.institution || '',
      city: r.city || '',
      participant_type: r.participant_type || 'Participant',
      event_name: r.event_name || 'THE INDIAN THINKATHON',
      created_at: r.created_at ? new Date(r.created_at).toISOString().slice(0, 19).replace('T', ' ') : '',
      status: r.status,
    });
  }

  return wb.xlsx.writeBuffer();
}

/**
 * Build individual Student Profile PDF buffer with TIE CLUB branding.
 * Strictly excludes passwords, hashes, tokens, and internal security fields.
 */
function buildStudentPdf(student, results = []) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Banner
    doc.rect(0, 0, doc.page.width, 86).fill('#242424');
    doc.fillColor('#F0EEE8').fontSize(20).font('Helvetica-Bold').text('TIE CLUB.', 48, 26);
    doc.fillColor('#F47732').fontSize(10).font('Helvetica-Bold').text('EMPOWERING SKILLS. BUILDING FUTURES.', 48, 52);
    doc.fillColor('#D9D5CC').fontSize(10).font('Helvetica').text('STUDENT TRAINING PROFILE', doc.page.width - 210, 38, {
      width: 162,
      align: 'right',
    });

    doc.moveDown(3);
    doc.fillColor('#242424').fontSize(16).font('Helvetica-Bold').text(student.full_name, 48, 108);
    doc.fillColor('#B95725').fontSize(11).font('Helvetica-Bold').text(`Register Number: ${student.student_code}`, 48, 130);

    doc.moveTo(48, 152).lineTo(doc.page.width - 48, 152).strokeColor('#D9D5CC').stroke();

    const rows = [
      ['Email Address', student.email],
      ['Phone Number', student.phone || 'Not provided'],
      ['College', student.college_name],
      ['Department', student.department_name || student.department_code],
      ['Academic Year', student.academic_year_label],
      ['Section', student.section_label],
      ['Training Batch', student.batch_name || 'Unassigned'],
      ['Assigned Trainer', student.trainer_name || 'Unassigned'],
      ['Account Status', student.account_status],
    ];

    let y = 168;
    for (const [label, value] of rows) {
      doc.fillColor('#353535').font('Helvetica-Bold').fontSize(10).text(`${label}:`, 48, y, { width: 140 });
      doc.fillColor('#242424').font('Helvetica').fontSize(10).text(String(value ?? '-'), 195, y, { width: 340 });
      y += 22;
    }

    y += 14;
    doc.fillColor('#242424').font('Helvetica-Bold').fontSize(13).text('Training & Assessment Summary', 48, y);
    y += 22;

    if (!results.length) {
      doc.fillColor('#353535').font('Helvetica').fontSize(10).text('No published assessment results recorded yet.', 48, y);
    } else {
      for (const r of results.slice(0, 12)) {
        doc
          .fillColor('#242424')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(`• ${r.assessment_title}`, 48, y, { width: 300 });
        doc
          .fillColor('#B95725')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(`${r.marks_obtained} / ${r.total_marks} (${r.percentage}%)`, 360, y, {
            width: 180,
            align: 'right',
          });
        y += 20;
      }
    }

    doc
      .fillColor('#353535')
      .font('Helvetica')
      .fontSize(8)
      .text(`Generated by TIE CLUB Platform on ${new Date().toISOString().slice(0, 10)}`, 48, doc.page.height - 50);

    doc.end();
  });
}

module.exports = {
  buildStudentsWorkbook,
  buildTrainersWorkbook,
  buildEventRegistrationsWorkbook,
  buildStudentPdf,
};
