import { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  BarChart3,
  Calendar,
  UserCheck,
  User,
  Quote,
  ArrowRight,
  MapPin,
  Monitor,
  Trophy,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { apiRequest } from '../../services/api';

const STUDENT_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { key: 'results', label: 'My Results', icon: BarChart3 },
  { key: 'events', label: 'Events', icon: Calendar },
  { key: 'trainer', label: 'My Trainer', icon: UserCheck },
  { key: 'profile', label: 'My Profile', icon: User },
];

function PerformanceRing({ percentage }) {
  const pct = Math.min(100, Math.max(0, Number(percentage || 0)));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
      <svg width="112" height="112" viewBox="0 0 112 112" aria-label={`Overall performance ${pct}%`}>
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="var(--color-dusty-white)"
          strokeWidth="11"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="var(--color-orange)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
        <text
          x="56"
          y="61"
          textAnchor="middle"
          fontSize="20"
          fontWeight="800"
          fill="var(--color-dark-graphite)"
        >
          {pct}%
        </text>
      </svg>
      <div>
        <Heading level="sm">Overall Performance</Heading>
        <Text tone="muted-light" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
          {pct >= 75 ? 'Excellent Progress! Keep up the good work.' : 'Keep practicing to boost your score.'}
        </Text>
      </div>
    </div>
  );
}

function StudentEventCard({ ev }) {
  const isThinkathon = ev.title === 'THE INDIAN THINKATHON';

  if (isThinkathon) {
    return (
      <Card
        variant="charcoal"
        style={{
          border: '1px solid rgba(244, 119, 50, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <Badge variant="solid-orange">National Event • All Institutions</Badge>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-orange)' }}>
            {ev.event_date}
          </span>
        </div>

        <div>
          <Heading level="sm" style={{ color: 'var(--color-warm-ivory)' }}>
            THE INDIAN THINKATHON
          </Heading>
          <Text style={{ color: 'var(--color-orange)', fontWeight: 600, fontSize: '0.875rem', marginTop: '0.2rem' }}>
            The Power to Think. The Courage to Do.
          </Text>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.825rem', color: 'var(--color-dusty-white)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <MapPin size={14} style={{ color: 'var(--color-orange)' }} /> {ev.venue || 'Chennai'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Monitor size={14} style={{ color: 'var(--color-orange)' }} /> In-person &amp; Virtual
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Trophy size={14} style={{ color: 'var(--color-orange)' }} /> Prize Pool: ₹175,000
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: 'auto', paddingTop: '0.35rem' }}>
          <Button to="/thinkathon" variant="primary" size="sm">
            View Event
            <ArrowRight size={14} />
          </Button>
          <Button to="/thinkathon/register" variant="outline-dark" size="sm">
            Register
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="dusty" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      <div>
        <Badge variant="orange">{ev.category}</Badge>
      </div>
      <Heading level="sm" style={{ marginTop: '0.25rem' }}>{ev.title}</Heading>
      <Text tone="muted-light" style={{ fontSize: '0.85rem' }}>
        {ev.event_date} • {ev.venue}
      </Text>
      <Text tone="muted-light" style={{ fontSize: '0.85rem' }}>
        {ev.description}
      </Text>
    </Card>
  );
}

export function StudentPanel() {
  const [tab, setTab] = useState('dashboard');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [dashboard, setDashboard] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [resultsData, setResultsData] = useState({ overallPercentage: 0, results: [], remarks: [] });
  const [events, setEvents] = useState([]);
  const [trainer, setTrainer] = useState(null);
  const [profile, setProfile] = useState(null);

  const loadTab = useCallback(async () => {
    setError('');
    try {
      if (tab === 'dashboard') {
        const res = await apiRequest('/student/dashboard');
        setDashboard(res.data);
      } else if (tab === 'assessments') {
        const res = await apiRequest('/student/assessments');
        setAssessments(res.data);
      } else if (tab === 'results') {
        const res = await apiRequest('/student/results');
        setResultsData(res.data);
      } else if (tab === 'events') {
        const res = await apiRequest('/student/events');
        setEvents(res.data);
      } else if (tab === 'trainer') {
        const res = await apiRequest('/student/trainer');
        setTrainer(res.data);
      } else if (tab === 'profile') {
        const res = await apiRequest('/student/profile');
        setProfile(res.data);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [tab]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const startAssessment = async (assessmentId) => {
    setError('');
    try {
      const res = await apiRequest(`/student/assessments/${assessmentId}`);
      setActiveAssessment(res.data);
      setAnswers({});
    } catch (err) {
      setError(err.message);
    }
  };

  const submitAssessment = async (e) => {
    e.preventDefault();
    if (!activeAssessment) return;
    try {
      const payload = Object.entries(answers).map(([questionId, answerText]) => ({
        questionId: Number(questionId),
        answerText,
      }));
      await apiRequest(`/student/assessments/${activeAssessment.assessment.id}/submit`, {
        method: 'POST',
        body: { answers: payload },
      });
      setNotice('Assessment submitted successfully.');
      setActiveAssessment(null);
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Student Learning Portal"
      subtitle={
        dashboard?.student
          ? `${dashboard.student.college_name} • ${dashboard.student.academic_year_label} • ${dashboard.student.department_code} Sec ${dashboard.student.section_label}`
          : 'TIE CLUB Student Workspace'
      }
      navItems={STUDENT_NAV}
      activeKey={tab}
      onSelect={(k) => {
        setTab(k);
        setActiveAssessment(null);
        setNotice('');
        setError('');
      }}
      headerRight={
        dashboard?.student?.college_name && (
          <Badge variant="orange">{dashboard.student.college_name}</Badge>
        )
      }
    >
      {error && <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)' }}>{error}</div>}
      {notice && <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>{notice}</div>}

      {tab === 'dashboard' && dashboard && (
        <>
          <div className="grid-2">
            <Card variant="ivory">
              <PerformanceRing percentage={dashboard.overallPercentage} />
            </Card>

            <Card variant="dusty">
              <Badge variant="charcoal">Assigned Trainer</Badge>
              <Heading level="md" style={{ marginTop: '0.5rem' }}>
                {dashboard.assignedTrainer?.full_name || 'Pending Batch Assignment'}
              </Heading>
              <Text tone="muted-light" style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>
                {dashboard.assignedTrainer?.designation || 'Automatically mapped from your batch'}
              </Text>
              <Text tone="muted-light" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                {dashboard.assignedTrainer?.expertise}
              </Text>
            </Card>
          </div>

          <div className="grid-2">
            <div className="dash__panel">
              <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Latest Results</Heading>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead><tr><th>Assessment</th><th>Score</th><th>Percentage</th></tr></thead>
                  <tbody>
                    {dashboard.latestResults.map((r) => (
                      <tr key={r.id}>
                        <td>{r.assessment_title}</td>
                        <td>{r.marks_obtained} / {r.total_marks}</td>
                        <td><strong>{r.percentage}%</strong></td>
                      </tr>
                    ))}
                    {dashboard.latestResults.length === 0 && (
                      <tr><td colSpan={3}>No published results yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="dash__panel">
              <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Trainer Remarks</Heading>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {dashboard.trainerRemarks.map((rm) => (
                  <Card key={rm.id} variant="dusty">
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                      <Quote size={18} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
                      <div>
                        <Text style={{ fontSize: '0.9rem' }}>{rm.remark_text}</Text>
                        <Text tone="muted-light" style={{ fontSize: '0.78rem', marginTop: '0.35rem' }}>
                          — {rm.trainer_name}
                        </Text>
                      </div>
                    </div>
                  </Card>
                ))}
                {dashboard.trainerRemarks.length === 0 && (
                  <Text tone="muted-light">No trainer remarks yet.</Text>
                )}
              </div>
            </div>
          </div>

          <div className="dash__panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <Heading level="sm">Upcoming Events</Heading>
              <Button variant="ghost" size="sm" onClick={() => setTab('events')}>
                View All Events
                <ArrowRight size={14} />
              </Button>
            </div>
            <div className="grid-2">
              {(dashboard.latestEvents || []).map((ev) => (
                <StudentEventCard key={ev.id} ev={ev} />
              ))}
              {(!dashboard.latestEvents || dashboard.latestEvents.length === 0) && (
                <Text tone="muted-light">No upcoming events at this time.</Text>
              )}
            </div>
          </div>
        </>
      )}

      {tab === 'assessments' && !activeAssessment && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>Published Assessments</Heading>
          <div className="grid-2">
            {assessments.map((a) => (
              <Card key={a.id} variant="dusty">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge variant="orange">{a.submission_status || 'AVAILABLE'}</Badge>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{a.total_marks} Marks</span>
                </div>
                <Heading level="sm" style={{ marginTop: '0.6rem' }}>{a.title}</Heading>
                <Text tone="muted-light" style={{ fontSize: '0.875rem', marginTop: '0.35rem', marginBottom: '1rem' }}>
                  {a.description}
                </Text>
                {a.submission_id ? (
                  <Badge variant="charcoal">
                    Submitted {a.percentage !== null ? `• ${a.percentage}%` : ''}
                  </Badge>
                ) : (
                  <Button variant="primary" size="sm" onClick={() => startAssessment(a.id)}>
                    Start Assessment
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'assessments' && activeAssessment && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '0.4rem' }}>{activeAssessment.assessment.title}</Heading>
          <Text tone="muted-light" style={{ marginBottom: '1.25rem' }}>{activeAssessment.assessment.instructions}</Text>
          <form onSubmit={submitAssessment} className="contact-form">
            {activeAssessment.questions.map((q, idx) => (
              <Card key={q.id} variant="dusty">
                <Heading level="sm" style={{ marginBottom: '0.6rem' }}>
                  Q{idx + 1}. {q.question_text} ({q.marks} Marks)
                </Heading>
                {Array.isArray(q.options) && q.options.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {q.options.map((opt) => (
                      <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt}
                          checked={answers[q.id] === opt}
                          onChange={() => setAnswers({ ...answers, [q.id]: opt })}
                          required
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    required
                  />
                )}
              </Card>
            ))}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Button type="submit" variant="primary">Submit Answers</Button>
              <Button type="button" variant="outline-light" onClick={() => setActiveAssessment(null)}>Cancel</Button>
            </div>
          </form>
        </div>
      )}

      {tab === 'results' && (
        <div className="dash__panel">
          <div style={{ marginBottom: '1.25rem' }}>
            <PerformanceRing percentage={resultsData.overallPercentage} />
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Assessment</th><th>Total Marks</th><th>Marks Obtained</th><th>Percentage</th><th>Status</th></tr></thead>
              <tbody>
                {resultsData.results.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.assessment_title}</strong></td>
                    <td>{r.total_marks}</td>
                    <td>{r.marks_obtained}</td>
                    <td><strong>{r.percentage}%</strong></td>
                    <td><Badge variant="orange">{r.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'events' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>Upcoming TIE CLUB Events</Heading>
          <div className="grid-2">
            {events.map((ev) => (
              <StudentEventCard key={ev.id} ev={ev} />
            ))}
          </div>
        </div>
      )}

      {tab === 'trainer' && (
        <div className="dash__panel" style={{ maxWidth: '540px' }}>
          <Badge variant="orange">Automatically Assigned by Batch</Badge>
          <Heading level="md" style={{ marginTop: '0.6rem' }}>
            {trainer?.full_name || 'No trainer assigned yet'}
          </Heading>
          {trainer && (
            <>
              <Text style={{ color: 'var(--color-deep-orange)', fontWeight: 600 }}>{trainer.designation}</Text>
              <Text tone="muted-light" style={{ marginTop: '0.5rem' }}>{trainer.expertise}</Text>
              <Text tone="muted-light" style={{ marginTop: '0.25rem' }}>Experience: {trainer.experience_years} years</Text>
            </>
          )}
        </div>
      )}

      {tab === 'profile' && profile && (
        <div className="dash__panel" style={{ maxWidth: '580px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <Heading level="md">My Profile (Read-Only)</Heading>
            <Badge variant="charcoal">Admin Managed</Badge>
          </div>
          <div style={{ display: 'grid', gap: '0.6rem', fontSize: '0.95rem' }}>
            <div><strong>Student ID:</strong> {profile.student_code}</div>
            <div><strong>Full Name:</strong> {profile.full_name}</div>
            <div><strong>Email:</strong> {profile.email}</div>
            <div><strong>College:</strong> {profile.college_name}</div>
            <div><strong>Academic Year:</strong> {profile.academic_year_label}</div>
            <div><strong>Department:</strong> {profile.department_name}</div>
            <div><strong>Section:</strong> {profile.section_label}</div>
            <div><strong>Assigned Trainer:</strong> {profile.assignedTrainer?.full_name || 'Unassigned'}</div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
