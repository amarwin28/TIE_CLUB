import { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  GitBranch,
  GraduationCap,
  Calendar,
  Image,
  ClipboardCheck,
  FileCheck2,
  BarChart3,
  MessageSquare,
  User,
  Layers,
  Bell,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { TrainerBatchSection } from './TrainerBatchSection';

const TRAINER_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'batches', label: 'My Batches', icon: Layers },
  { key: 'pending-submissions', label: 'Pending Submissions', icon: UserCheck },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'assignments', label: 'My Assignments', icon: GitBranch },
  { key: 'students', label: 'My Students', icon: GraduationCap },
  { key: 'events', label: 'Events', icon: Calendar },
  { key: 'posters', label: 'Posters', icon: Image },
  { key: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { key: 'submissions', label: 'Submissions', icon: FileCheck2 },
  { key: 'results', label: 'Results', icon: BarChart3 },
  { key: 'remarks', label: 'Remarks', icon: MessageSquare },
  { key: 'profile', label: 'My Profile', icon: User },
];

export function TrainerPanel() {
  const { user } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [dashboard, setDashboard] = useState({ stats: {}, recentResults: [] });
  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [events, setEvents] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  const [assessForm, setAssessForm] = useState({
    title: '',
    description: '',
    assignmentIndex: '0',
    totalMarks: 20,
    durationMinutes: 20,
    questionText: '',
    optA: '',
    optB: '',
    optC: '',
    correctAnswer: '',
  });
  const [evalMarks, setEvalMarks] = useState({});
  const [evalRemarks, setEvalRemarks] = useState({});
  const [remarkForm, setRemarkForm] = useState({ studentId: '', remarkText: '' });

  const loadTab = useCallback(async () => {
    setError('');
    try {
      if (tab === 'dashboard') {
        const res = await apiRequest('/trainer/dashboard');
        setDashboard(res.data);
      } else if (tab === 'assignments') {
        const res = await apiRequest('/trainer/assignments');
        setAssignments(res.data);
      } else if (tab === 'students' || tab === 'remarks') {
        const res = await apiRequest(`/trainer/students?search=${encodeURIComponent(studentSearch)}`);
        setStudents(res.data);
      } else if (tab === 'events' || tab === 'posters') {
        const res = await apiRequest('/trainer/events');
        setEvents(res.data);
      } else if (tab === 'assessments') {
        const [aRes, asgRes] = await Promise.all([
          apiRequest('/trainer/assessments'),
          apiRequest('/trainer/assignments'),
        ]);
        setAssessments(aRes.data);
        setAssignments(asgRes.data);
      } else if (tab === 'submissions' || tab === 'results') {
        const res = await apiRequest('/trainer/submissions');
        setSubmissions(res.data);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [tab, studentSearch]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  useEffect(() => {
    apiRequest('/trainer/notifications')
      .then((res) => setUnreadCount(res.data?.unreadCount || 0))
      .catch(() => {});
  }, [tab]);

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    setError('');
    const batch = assignments[Number(assessForm.assignmentIndex)];
    if (!batch) {
      setError('You must have an assigned batch to create an assessment.');
      return;
    }
    try {
      await apiRequest('/trainer/assessments', {
        method: 'POST',
        body: {
          title: assessForm.title,
          description: assessForm.description,
          collegeId: batch.college_id,
          academicYearId: batch.academic_year_id,
          departmentId: batch.department_id,
          sectionId: batch.section_id,
          totalMarks: Number(assessForm.totalMarks),
          durationMinutes: Number(assessForm.durationMinutes),
          submitForApproval: true,
          questions: assessForm.questionText
            ? [
                {
                  questionText: assessForm.questionText,
                  questionType: 'MCQ',
                  options: [assessForm.optA, assessForm.optB, assessForm.optC].filter(Boolean),
                  correctAnswer: assessForm.correctAnswer,
                  marks: Number(assessForm.totalMarks),
                },
              ]
            : [],
        },
      });
      setNotice('Assessment submitted for central Admin approval.');
      setAssessForm({ ...assessForm, title: '', description: '', questionText: '', optA: '', optB: '', optC: '', correctAnswer: '' });
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEvaluate = async (submissionId) => {
    try {
      await apiRequest(`/trainer/submissions/${submissionId}/evaluate`, {
        method: 'POST',
        body: {
          marksObtained: Number(evalMarks[submissionId] ?? 0),
          remarkText: evalRemarks[submissionId] || '',
          publishResult: true,
        },
      });
      setNotice('Submission evaluated and result published.');
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddRemark = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/trainer/remarks', {
        method: 'POST',
        body: remarkForm,
      });
      setNotice('Trainer remark saved.');
      setRemarkForm({ studentId: '', remarkText: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Trainer Portal"
      subtitle="Manage your assigned batches, students, assessments, and evaluations"
      navItems={TRAINER_NAV}
      activeKey={tab}
      onSelect={(k) => {
        setTab(k);
        setNotice('');
        setError('');
      }}
      headerRight={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Button size="sm" variant={unreadCount > 0 ? 'primary' : 'outline-light'} onClick={() => setTab('notifications')}>
            <Bell size={14} /> Notifications ({unreadCount})
          </Button>
          <Badge variant="solid-orange">TRAINER</Badge>
        </div>
      }
    >
      {error && <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)' }}>{error}</div>}
      {notice && <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>{notice}</div>}

      {tab === 'dashboard' && (
        <>
          <div className="dash__stats-grid">
            <div className="dash__stat-card"><div><div className="dash__stat-value">{dashboard.stats.assignedColleges ?? 0}</div><div className="dash__stat-label">Assigned Colleges</div></div></div>
            <div className="dash__stat-card"><div><div className="dash__stat-value">{dashboard.stats.assignedBatches ?? 0}</div><div className="dash__stat-label">Assigned Batches</div></div></div>
            <div className="dash__stat-card"><div><div className="dash__stat-value">{dashboard.stats.totalStudents ?? 0}</div><div className="dash__stat-label">Assigned Students</div></div></div>
            <div className="dash__stat-card"><div><div className="dash__stat-value">{dashboard.stats.pendingSubmissions ?? 0}</div><div className="dash__stat-label">Pending Submissions</div></div></div>
          </div>

          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '1rem' }}>Recent Student Results</Heading>
            <div className="table-wrapper">
              <table className="data-table">
                <thead><tr><th>Student</th><th>Assessment</th><th>Marks</th><th>Percentage</th></tr></thead>
                <tbody>
                  {(dashboard.recentResults || []).map((r) => (
                    <tr key={r.id}>
                      <td>{r.student_code} — {r.student_name}</td>
                      <td>{r.assessment_title}</td>
                      <td>{r.marks_obtained} / {r.total_marks}</td>
                      <td><strong>{r.percentage}%</strong></td>
                    </tr>
                  ))}
                  {(!dashboard.recentResults || dashboard.recentResults.length === 0) && (
                    <tr><td colSpan={4}>No evaluated results yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'assignments' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>My Assigned College &amp; Batches</Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>College</th><th>Academic Year</th><th>Department</th><th>Section</th><th>Status</th></tr></thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.college_name}</strong></td>
                    <td>{a.academic_year_label}</td>
                    <td>{a.department_name} ({a.department_code})</td>
                    <td>Section {a.section_label}</td>
                    <td><Badge variant="orange">{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div className="dash__panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <Heading level="md">My Assigned Students</Heading>
            <input className="dash__input" placeholder="Search assigned students..." value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>ID</th><th>Name</th><th>College</th><th>Batch</th><th>Avg %</th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.student_code}</strong></td>
                    <td>{s.full_name}</td>
                    <td>{s.college_name}</td>
                    <td>{s.academic_year_label} • {s.department_code}-{s.section_label}</td>
                    <td><strong>{s.avg_percentage}%</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'assessments' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Create Assessment (Requires Admin Approval)</Heading>
            <form onSubmit={handleCreateAssessment} className="contact-form">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
                <input className="dash__input" placeholder="Assessment Title" value={assessForm.title} onChange={(e) => setAssessForm({ ...assessForm, title: e.target.value })} required />
                <select className="dash__select" value={assessForm.assignmentIndex} onChange={(e) => setAssessForm({ ...assessForm, assignmentIndex: e.target.value })}>
                  {assignments.map((a, idx) => (
                    <option key={a.id} value={idx}>{a.college_name} • {a.department_code}-{a.section_label}</option>
                  ))}
                </select>
                <input className="dash__input" type="number" placeholder="Total Marks" value={assessForm.totalMarks} onChange={(e) => setAssessForm({ ...assessForm, totalMarks: e.target.value })} required />
              </div>
              <input className="dash__input" placeholder="Sample Question (MCQ)" value={assessForm.questionText} onChange={(e) => setAssessForm({ ...assessForm, questionText: e.target.value })} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                <input className="dash__input" placeholder="Option A" value={assessForm.optA} onChange={(e) => setAssessForm({ ...assessForm, optA: e.target.value })} />
                <input className="dash__input" placeholder="Option B" value={assessForm.optB} onChange={(e) => setAssessForm({ ...assessForm, optB: e.target.value })} />
                <input className="dash__input" placeholder="Option C" value={assessForm.optC} onChange={(e) => setAssessForm({ ...assessForm, optC: e.target.value })} />
                <input className="dash__input" placeholder="Exact Correct Option" value={assessForm.correctAnswer} onChange={(e) => setAssessForm({ ...assessForm, correctAnswer: e.target.value })} />
              </div>
              <Button type="submit" variant="primary" size="sm">Submit for Admin Approval</Button>
            </form>
          </div>

          <div className="dash__panel">
            <div className="table-wrapper">
              <table className="data-table">
                <thead><tr><th>Title</th><th>Batch</th><th>Marks</th><th>Approval Status</th></tr></thead>
                <tbody>
                  {assessments.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.title}</strong></td>
                      <td>{a.college_name} • {a.department_code}-{a.section_label}</td>
                      <td>{a.total_marks}</td>
                      <td><Badge variant="orange">{a.approval_status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {(tab === 'submissions' || tab === 'results') && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>Student Submissions &amp; Evaluation</Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Student</th><th>Assessment</th><th>Status</th><th>Marks</th><th>Remark</th><th>Action</th></tr></thead>
              <tbody>
                {submissions.map((sub) => (
                  <tr key={sub.submission_id}>
                    <td><strong>{sub.student_code}</strong> — {sub.student_name}</td>
                    <td>{sub.assessment_title} (/{sub.total_marks})</td>
                    <td><Badge variant="orange">{sub.status}</Badge></td>
                    <td>
                      <input
                        type="number"
                        className="dash__input"
                        style={{ width: '80px' }}
                        defaultValue={sub.marks_obtained ?? ''}
                        onChange={(e) => setEvalMarks({ ...evalMarks, [sub.submission_id]: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="dash__input"
                        placeholder="Add remark..."
                        onChange={(e) => setEvalRemarks({ ...evalRemarks, [sub.submission_id]: e.target.value })}
                      />
                    </td>
                    <td>
                      <Button size="sm" variant="primary" onClick={() => handleEvaluate(sub.submission_id)}>
                        Save &amp; Publish
                      </Button>
                    </td>
                  </tr>
                ))}
                {submissions.length === 0 && (
                  <tr><td colSpan={6}>No submissions found for your assessments.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'remarks' && (
        <div className="dash__panel" style={{ maxWidth: '620px' }}>
          <Heading level="md" style={{ marginBottom: '1rem' }}>Add Student Remark</Heading>
          <form className="contact-form" onSubmit={handleAddRemark}>
            <select className="dash__select" value={remarkForm.studentId} onChange={(e) => setRemarkForm({ ...remarkForm, studentId: e.target.value })} required>
              <option value="">Select Assigned Student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.student_code} — {s.full_name}</option>
              ))}
            </select>
            <textarea className="form-textarea" rows={3} placeholder="Enter constructive feedback..." value={remarkForm.remarkText} onChange={(e) => setRemarkForm({ ...remarkForm, remarkText: e.target.value })} required />
            <Button type="submit" variant="primary" size="md">Save Remark</Button>
          </form>
        </div>
      )}

      {(tab === 'events' || tab === 'posters') && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>Events &amp; Posters</Heading>
          <div className="grid-3">
            {events.map((ev) => (
              <Card key={ev.id} variant="dusty">
                <Badge variant="charcoal">{ev.status}</Badge>
                <Heading level="sm" style={{ marginTop: '0.5rem' }}>{ev.title}</Heading>
                <Text tone="muted-light" style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
                  {ev.event_date} • {ev.venue}
                </Text>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="dash__panel" style={{ maxWidth: '560px' }}>
          <Heading level="md" style={{ marginBottom: '1rem' }}>Trainer Profile</Heading>
          <Text><strong>Name:</strong> {user?.profile?.full_name}</Text>
          <Text><strong>Email:</strong> {user?.email}</Text>
          <Text><strong>Designation:</strong> {user?.profile?.designation}</Text>
          <Text><strong>Expertise:</strong> {user?.profile?.expertise}</Text>
        </div>
      )}

      {(tab === 'batches' || tab === 'pending-submissions' || tab === 'notifications') && (
        <TrainerBatchSection
          mode={tab}
          selectedBatchId={selectedBatchId}
          onSelectBatch={(bId, switchToBatches) => {
            setSelectedBatchId(bId);
            if (switchToBatches) setTab('batches');
          }}
          onNotificationsChanged={setUnreadCount}
        />
      )}
    </DashboardLayout>
  );
}
