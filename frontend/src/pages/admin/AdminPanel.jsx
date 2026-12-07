import { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  Users,
  GraduationCap,
  GitBranch,
  Calendar,
  Image,
  ClipboardCheck,
  CheckSquare,
  BarChart3,
  FileSpreadsheet,
  Bell,
  ShieldAlert,
  Settings,
  Trash2,
  Trophy,
  Download,
  Eye,
  FileText,
  Layers,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { apiRequest, downloadAuthFile, resolveAssetUrl } from '../../services/api';
import { AdminThinkathonSection } from './AdminThinkathonSection';
import { AdminBatchPortalSection } from './AdminBatchPortalSection';

const ADMIN_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'add-college', label: 'Add College', icon: PlusCircle },
  { key: 'colleges', label: 'Colleges', icon: Building2 },
  { key: 'trainers', label: 'Trainers', icon: Users },
  { key: 'batches', label: 'Batches', icon: Layers },
  { key: 'assignments', label: 'Trainer Assignments', icon: GitBranch },
  { key: 'students', label: 'Students', icon: GraduationCap },
  { key: 'pending-students', label: 'Pending Approvals', icon: UserCheck },
  { key: 'events', label: 'Events', icon: Calendar },
  { key: 'posters', label: 'Posters', icon: Image },
  { key: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { key: 'approval', label: 'Assessment Approval', icon: CheckSquare },
  { key: 'results', label: 'Results', icon: BarChart3 },
  { key: 'reports', label: 'Reports', icon: FileSpreadsheet },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'audit', label: 'Audit Logs', icon: ShieldAlert },
  { key: 'thinkathon-overview', label: 'Thinkathon: Overview', icon: Trophy },
  { key: 'thinkathon-registrations', label: 'Thinkathon: Registrations', icon: GraduationCap },
  { key: 'thinkathon-reports', label: 'Thinkathon: Reports', icon: FileSpreadsheet },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function AdminPanel() {
  const [tab, setTab] = useState('dashboard');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Shared academic options
  const [academic, setAcademic] = useState({
    colleges: [],
    academicYears: [],
    departments: [],
    sections: [],
  });

  // Data states
  const [dashboard, setDashboard] = useState({ stats: {}, recentActivities: [] });
  const [colleges, setColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [trainers, setTrainers] = useState([]);
  const [trainerSearch, setTrainerSearch] = useState('');
  const [selectedTrainerProfile, setSelectedTrainerProfile] = useState(null);
  const [batchesList, setBatchesList] = useState([]);
  const [selectedStudentProfile, setSelectedStudentProfile] = useState(null);
  const [studentViewMode, setStudentViewMode] = useState('all'); // 'all' | 'trainer-batch'

  // Students (strict 10-per-page server pagination)
  const [studentsData, setStudentsData] = useState({
    items: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
  const [studentFilters, setStudentFilters] = useState({
    page: 1,
    search: '',
    collegeId: '',
    academicYearId: '',
    departmentId: '',
    sectionId: '',
    trainerId: '',
    batchId: '',
  });

  const [events, setEvents] = useState([]);
  const [posters, setPosters] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [results, setResults] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Forms
  const [collegeForm, setCollegeForm] = useState({
    name: '',
    code: '',
    address: '',
    city: '',
    state: '',
    contactEmail: '',
    contactPhone: '',
  });
  const [trainerForm, setTrainerForm] = useState({
    fullName: '',
    email: '',
    password: '',
    designation: '',
    expertise: '',
    experienceYears: 3,
  });
  const [studentForm, setStudentForm] = useState({
    studentCode: '',
    fullName: '',
    email: '',
    password: '',
    collegeId: '',
    academicYearId: '',
    departmentId: '',
    sectionId: '',
  });
  const [eventForm, setEventForm] = useState({
    collegeId: '',
    title: '',
    category: 'Communication Event',
    eventDate: '',
    venue: '',
    description: '',
  });
  const [posterForm, setPosterForm] = useState({
    eventId: '',
    title: '',
    subtitle: '',
    file: null,
  });

  const loadAcademic = useCallback(async () => {
    try {
      const res = await apiRequest('/public/academic-options');
      setAcademic(res.data);
    } catch {
      // handled per tab
    }
  }, []);

  const loadStudents = useCallback(async () => {
    const qs = new URLSearchParams();
    qs.set('page', String(studentFilters.page));
    if (studentFilters.search) qs.set('search', studentFilters.search);
    if (studentFilters.collegeId) qs.set('collegeId', studentFilters.collegeId);
    if (studentFilters.academicYearId) qs.set('academicYearId', studentFilters.academicYearId);
    if (studentFilters.departmentId) qs.set('departmentId', studentFilters.departmentId);
    if (studentFilters.sectionId) qs.set('sectionId', studentFilters.sectionId);
    if (studentFilters.trainerId) qs.set('trainerId', studentFilters.trainerId);
    if (studentFilters.batchId) qs.set('batchId', studentFilters.batchId);

    const res = await apiRequest(`/admin/students?${qs.toString()}`);
    setStudentsData(res.data);
  }, [studentFilters]);

  const loadTab = useCallback(async () => {
    setError('');
    try {
      if (tab === 'dashboard') {
        const res = await apiRequest('/admin/dashboard');
        setDashboard(res.data);
      } else if (tab === 'colleges' || tab === 'add-college') {
        const res = await apiRequest(`/admin/colleges?search=${encodeURIComponent(collegeSearch)}`);
        setColleges(res.data);
      } else if (tab === 'trainers') {
        const res = await apiRequest(`/admin/trainers?search=${encodeURIComponent(trainerSearch)}`);
        setTrainers(res.data);
      } else if (tab === 'students') {
        await Promise.all([
          loadStudents(),
          apiRequest('/admin/trainers').then((r) => setTrainers(r.data)),
          apiRequest('/admin/batches').then((r) => setBatchesList(r.data)),
        ]);
      } else if (tab === 'events') {
        const res = await apiRequest('/admin/events');
        setEvents(res.data);
      } else if (tab === 'posters') {
        const [pRes, eRes] = await Promise.all([
          apiRequest('/admin/posters'),
          apiRequest('/admin/events'),
        ]);
        setPosters(pRes.data);
        setEvents(eRes.data);
      } else if (tab === 'assessments' || tab === 'approval') {
        const res = await apiRequest('/admin/assessments');
        setAssessments(res.data);
      } else if (tab === 'results' || tab === 'reports') {
        const res = await apiRequest('/admin/results');
        setResults(res.data);
      } else if (tab === 'audit') {
        const res = await apiRequest('/admin/audit-logs');
        setAuditLogs(res.data);
      } else if (tab === 'notifications') {
        const res = await apiRequest('/admin/notifications');
        setNotifications(res.data);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [tab, collegeSearch, trainerSearch, loadStudents]);

  useEffect(() => {
    loadAcademic();
  }, [loadAcademic]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const handleCreateCollege = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/admin/colleges', { method: 'POST', body: collegeForm });
      setNotice('College added successfully.');
      setCollegeForm({ name: '', code: '', address: '', city: '', state: '', contactEmail: '', contactPhone: '' });
      await loadAcademic();
      setTab('colleges');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCollege = async (id, name) => {
    if (!window.confirm(`Confirm removing or deactivating "${name}"?`)) return;
    try {
      const res = await apiRequest(`/admin/colleges/${id}`, { method: 'DELETE' });
      setNotice(res.message);
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateTrainer = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/admin/trainers', { method: 'POST', body: trainerForm });
      setNotice('Trainer created successfully.');
      setTrainerForm({ fullName: '', email: '', password: '', designation: '', expertise: '', experienceYears: 3 });
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteTrainer = async (id, name) => {
    if (!window.confirm(`Confirm deactivating trainer "${name}"?`)) return;
    try {
      const res = await apiRequest(`/admin/trainers/${id}`, { method: 'DELETE' });
      setNotice(res.message);
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/admin/students', { method: 'POST', body: studentForm });
      setNotice('Student registered successfully.');
      setStudentForm({ studentCode: '', fullName: '', email: '', password: '', collegeId: '', academicYearId: '', departmentId: '', sectionId: '' });
      await loadStudents();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteStudent = async (id, name) => {
    if (!window.confirm(`Confirm deleting/deactivating student "${name}"?`)) return;
    try {
      const res = await apiRequest(`/admin/students/${id}`, { method: 'DELETE' });
      setNotice(res.message);
      await loadStudents();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReviewAssessment = async (id, decision) => {
    try {
      await apiRequest(`/admin/assessments/${id}/review`, {
        method: 'PATCH',
        body: { decision },
      });
      setNotice(`Assessment ${decision.toLowerCase()}d.`);
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/events', { method: 'POST', body: eventForm });
      setNotice('Event created.');
      setEventForm({ collegeId: '', title: '', category: 'Communication Event', eventDate: '', venue: '', description: '' });
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUploadPoster = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', posterForm.title);
      fd.append('subtitle', posterForm.subtitle);
      if (posterForm.eventId) fd.append('eventId', posterForm.eventId);
      if (posterForm.file) fd.append('poster', posterForm.file);
      await apiRequest('/admin/posters', { method: 'POST', body: fd });
      setNotice('Poster uploaded.');
      setPosterForm({ eventId: '', title: '', subtitle: '', file: null });
      await loadTab();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Central Administration"
      subtitle="Manage colleges, trainers, students, assignments, events, and assessments"
      navItems={ADMIN_NAV}
      activeKey={tab}
      onSelect={(k) => {
        setTab(k);
        setNotice('');
        setError('');
      }}
      headerRight={<Badge variant="solid-orange">ADMIN CONSOLE</Badge>}
    >
      {error && (
        <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)', backgroundColor: 'rgba(185,87,37,0.12)' }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="dash__panel" style={{ borderColor: 'var(--color-orange)', backgroundColor: 'rgba(244,119,50,0.12)' }}>
          {notice}
        </div>
      )}

      {tab === 'dashboard' && (
        <>
          <div className="dash__stats-grid">
            {[
              { label: 'Total Colleges', val: dashboard.stats.totalColleges ?? 0, icon: Building2 },
              { label: 'Total Trainers', val: dashboard.stats.totalTrainers ?? 0, icon: Users },
              { label: 'Total Students', val: dashboard.stats.totalStudents ?? 0, icon: GraduationCap },
              { label: 'Pending Approvals', val: dashboard.stats.pendingApprovals ?? 0, icon: CheckSquare },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="dash__stat-card">
                  <div>
                    <div className="dash__stat-value">{s.val}</div>
                    <div className="dash__stat-label">{s.label}</div>
                  </div>
                  <div className="dash__stat-icon"><Icon size={20} /></div>
                </div>
              );
            })}
          </div>

          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '1rem' }}>Recent Activities</Heading>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Role</th>
                    <th>Entity</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {(dashboard.recentActivities || []).map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.action}</strong></td>
                      <td><Badge variant="orange">{a.actor_role || 'SYSTEM'}</Badge></td>
                      <td>{a.entity_type} #{a.entity_id}</td>
                      <td>{new Date(a.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!dashboard.recentActivities || dashboard.recentActivities.length === 0) && (
                    <tr><td colSpan={4}>No recent activity recorded.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'add-college' && (
        <div className="dash__panel" style={{ maxWidth: '640px' }}>
          <Heading level="md" style={{ marginBottom: '1rem' }}>Add New College</Heading>
          <form className="contact-form" onSubmit={handleCreateCollege}>
            <input className="dash__input" placeholder="College Name" value={collegeForm.name} onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })} required />
            <input className="dash__input" placeholder="College Code (e.g. DCCE)" value={collegeForm.code} onChange={(e) => setCollegeForm({ ...collegeForm, code: e.target.value })} required />
            <input className="dash__input" placeholder="Address" value={collegeForm.address} onChange={(e) => setCollegeForm({ ...collegeForm, address: e.target.value })} required />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <input className="dash__input" placeholder="City" value={collegeForm.city} onChange={(e) => setCollegeForm({ ...collegeForm, city: e.target.value })} required />
              <input className="dash__input" placeholder="State" value={collegeForm.state} onChange={(e) => setCollegeForm({ ...collegeForm, state: e.target.value })} required />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <input className="dash__input" type="email" placeholder="Contact Email" value={collegeForm.contactEmail} onChange={(e) => setCollegeForm({ ...collegeForm, contactEmail: e.target.value })} />
              <input className="dash__input" placeholder="Contact Phone" value={collegeForm.contactPhone} onChange={(e) => setCollegeForm({ ...collegeForm, contactPhone: e.target.value })} />
            </div>
            <Button type="submit" variant="primary">Save College</Button>
          </form>
        </div>
      )}

      {tab === 'colleges' && (
        <div className="dash__panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <Heading level="md">Colleges Management</Heading>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="dash__input" placeholder="Search colleges..." value={collegeSearch} onChange={(e) => setCollegeSearch(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => setTab('add-college')}>+ Add College</Button>
            </div>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>College Name</th>
                  <th>Location</th>
                  <th>Trainers</th>
                  <th>Students</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {colleges.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.code}</strong></td>
                    <td>{c.name}</td>
                    <td>{c.city}, {c.state}</td>
                    <td>{c.trainer_count}</td>
                    <td>{c.student_count}</td>
                    <td><Badge variant={c.status === 'ACTIVE' ? 'orange' : 'charcoal'}>{c.status}</Badge></td>
                    <td>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleDeleteCollege(c.id, c.name)} aria-label={`Delete ${c.name}`}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'trainers' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Add Trainer</Heading>
            <form onSubmit={handleCreateTrainer} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
              <input className="dash__input" placeholder="Full Name" value={trainerForm.fullName} onChange={(e) => setTrainerForm({ ...trainerForm, fullName: e.target.value })} required />
              <input className="dash__input" type="email" placeholder="Email" value={trainerForm.email} onChange={(e) => setTrainerForm({ ...trainerForm, email: e.target.value })} required />
              <input className="dash__input" type="password" placeholder="Password" value={trainerForm.password} onChange={(e) => setTrainerForm({ ...trainerForm, password: e.target.value })} required />
              <input className="dash__input" placeholder="Designation" value={trainerForm.designation} onChange={(e) => setTrainerForm({ ...trainerForm, designation: e.target.value })} required />
              <input className="dash__input" placeholder="Expertise" value={trainerForm.expertise} onChange={(e) => setTrainerForm({ ...trainerForm, expertise: e.target.value })} required />
              <Button type="submit" variant="primary" size="sm">Create Trainer</Button>
            </form>
          </div>

          <div className="dash__panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <Heading level="md">Trainers Directory</Heading>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input className="dash__input" placeholder="Search trainers..." value={trainerSearch} onChange={(e) => setTrainerSearch(e.target.value)} />
                <Button size="sm" variant="primary" onClick={() => downloadAuthFile('/admin/trainers/export/xlsx', 'tie-club-trainers-assignments.xlsx').catch((e) => setError(e.message))}>
                  <Download size={14} /> Export Excel
                </Button>
              </div>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Designation</th><th>Expertise</th><th>Batches</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {trainers.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.full_name}</strong></td>
                      <td>{t.email}</td>
                      <td>{t.designation}</td>
                      <td>{t.expertise}</td>
                      <td>{t.assignment_count}</td>
                      <td><Badge variant="orange">{t.status}</Badge></td>
                      <td style={{ display: 'flex', gap: '0.3rem' }}>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="View Trainer Profile"
                          onClick={async () => {
                            try {
                              const r = await apiRequest(`/admin/trainers/${t.id}/profile`);
                              setSelectedTrainerProfile(r.data);
                            } catch (e) {
                              setError(e.message);
                            }
                          }}
                        >
                          <Eye size={15} />
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleDeleteTrainer(t.id, t.full_name)}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedTrainerProfile && (
            <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <Heading level="md">{selectedTrainerProfile.trainer.full_name} — Trainer Profile</Heading>
                <Button size="sm" variant="outline-light" onClick={() => setSelectedTrainerProfile(null)}>Close</Button>
              </div>
              <Text tone="muted-light" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                {selectedTrainerProfile.trainer.designation} • {selectedTrainerProfile.trainer.expertise} • {selectedTrainerProfile.trainer.email} • {selectedTrainerProfile.trainer.phone || 'No phone'}
              </Text>
              <Heading level="sm" style={{ marginBottom: '0.5rem' }}>Assigned Batches ({selectedTrainerProfile.batches.length})</Heading>
              <div className="table-wrapper" style={{ marginBottom: '1rem' }}>
                <table className="data-table">
                  <thead><tr><th>Batch</th><th>College</th><th>Dept / Year / Sec</th><th>Students</th></tr></thead>
                  <tbody>
                    {selectedTrainerProfile.batches.map((b) => (
                      <tr key={b.assignment_id}>
                        <td><strong>{b.batch_name}</strong> ({b.batch_code})</td>
                        <td>{b.college_name}</td>
                        <td>{b.department_code} • {b.academic_year_label} • Sec {b.section_label}</td>
                        <td>{b.student_count}</td>
                      </tr>
                    ))}
                    {selectedTrainerProfile.batches.length === 0 && <tr><td colSpan={4}>No active batch assignments.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'students' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Register Student</Heading>
            <form onSubmit={handleCreateStudent} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem' }}>
              <input className="dash__input" placeholder="Student ID (e.g. TIE013)" value={studentForm.studentCode} onChange={(e) => setStudentForm({ ...studentForm, studentCode: e.target.value })} required />
              <input className="dash__input" placeholder="Full Name" value={studentForm.fullName} onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })} required />
              <input className="dash__input" type="email" placeholder="Email" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} required />
              <input className="dash__input" type="password" placeholder="Password" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} required />
              <select className="dash__select" value={studentForm.collegeId} onChange={(e) => setStudentForm({ ...studentForm, collegeId: e.target.value })} required>
                <option value="">College</option>
                {academic.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="dash__select" value={studentForm.academicYearId} onChange={(e) => setStudentForm({ ...studentForm, academicYearId: e.target.value })} required>
                <option value="">Year</option>
                {academic.academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <select className="dash__select" value={studentForm.departmentId} onChange={(e) => setStudentForm({ ...studentForm, departmentId: e.target.value })} required>
                <option value="">Department</option>
                {academic.departments.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
              </select>
              <select className="dash__select" value={studentForm.sectionId} onChange={(e) => setStudentForm({ ...studentForm, sectionId: e.target.value })} required>
                <option value="">Section</option>
                {academic.sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <Button type="submit" variant="primary" size="sm">Add Student</Button>
            </form>
          </div>

          <div className="dash__panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
              <Heading level="md">
                Students Management ({studentsData.pagination.total} total)
              </Heading>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Button size="sm" variant={studentViewMode === 'all' ? 'primary' : 'outline-light'} onClick={() => setStudentViewMode('all')}>
                  All Students
                </Button>
                <Button size="sm" variant={studentViewMode === 'trainer-batch' ? 'primary' : 'outline-light'} onClick={() => setStudentViewMode('trainer-batch')}>
                  By Trainer &amp; Batch
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const qs = new URLSearchParams();
                    if (studentFilters.search) qs.set('search', studentFilters.search);
                    if (studentFilters.collegeId) qs.set('collegeId', studentFilters.collegeId);
                    if (studentFilters.academicYearId) qs.set('academicYearId', studentFilters.academicYearId);
                    if (studentFilters.departmentId) qs.set('departmentId', studentFilters.departmentId);
                    if (studentFilters.sectionId) qs.set('sectionId', studentFilters.sectionId);
                    if (studentFilters.trainerId) qs.set('trainerId', studentFilters.trainerId);
                    if (studentFilters.batchId) qs.set('batchId', studentFilters.batchId);
                    downloadAuthFile(`/admin/students/export/xlsx?${qs.toString()}`, 'tie-club-students.xlsx').catch((e) => setError(e.message));
                  }}
                >
                  <Download size={14} /> Export Excel (.xlsx)
                </Button>
              </div>
            </div>

            <div className="dash__filters">
              <input
                className="dash__input"
                placeholder="Search name, reg no, or email..."
                value={studentFilters.search}
                onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, search: e.target.value })}
              />
              {studentViewMode === 'all' && (
                <>
                  <select className="dash__select" value={studentFilters.collegeId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, collegeId: e.target.value })}>
                    <option value="">All Colleges</option>
                    {academic.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select className="dash__select" value={studentFilters.academicYearId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, academicYearId: e.target.value })}>
                    <option value="">All Years</option>
                    {academic.academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                  </select>
                  <select className="dash__select" value={studentFilters.departmentId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, departmentId: e.target.value })}>
                    <option value="">All Departments</option>
                    {academic.departments.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
                  </select>
                  <select className="dash__select" value={studentFilters.sectionId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, sectionId: e.target.value })}>
                    <option value="">All Sections</option>
                    {academic.sections.map((s) => <option key={s.id} value={s.id}>Sec {s.label}</option>)}
                  </select>
                </>
              )}
              <select className="dash__select" value={studentFilters.trainerId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, trainerId: e.target.value, batchId: '' })}>
                <option value="">{studentViewMode === 'trainer-batch' ? '1. Select Trainer' : 'All Trainers'}</option>
                {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
              <select className="dash__select" value={studentFilters.batchId} onChange={(e) => setStudentFilters({ ...studentFilters, page: 1, batchId: e.target.value })}>
                <option value="">{studentViewMode === 'trainer-batch' ? '2. Select Batch' : 'All Batches'}</option>
                {batchesList
                  .filter((b) => !studentFilters.trainerId || (b.trainers || []).some((t) => String(t.trainer_id) === String(studentFilters.trainerId)))
                  .map((b) => <option key={b.id} value={b.id}>{b.batch_name} ({b.batch_code})</option>)}
              </select>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr><th>ID</th><th>Name</th><th>College</th><th>Section &amp; Batch</th><th>Trainer</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {studentsData.items.map((st) => (
                    <tr key={st.id}>
                      <td><strong>{st.student_code}</strong></td>
                      <td>{st.full_name}</td>
                      <td>{st.college_name}</td>
                      <td>{st.academic_year_label} • {st.department_code}-{st.section_label} ({st.batch_name || '-'})</td>
                      <td>{st.trainer_name || 'Unassigned'}</td>
                      <td><Badge variant="orange">{st.account_status}</Badge></td>
                      <td style={{ display: 'flex', gap: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="View Profile"
                          onClick={async () => {
                            try {
                              const r = await apiRequest(`/admin/students/${st.id}/profile`);
                              setSelectedStudentProfile(r.data);
                            } catch (e) {
                              setError(e.message);
                            }
                          }}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="Download PDF"
                          onClick={() => downloadAuthFile(`/admin/students/${st.id}/pdf`, `student-${st.student_code}.pdf`).catch((e) => setError(e.message))}
                        >
                          <FileText size={15} />
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleDeleteStudent(st.id, st.full_name)}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {studentsData.items.length === 0 && (
                    <tr><td colSpan={7}>No matching students found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="dash__pagination">
              <span style={{ fontSize: '0.85rem' }}>
                Page {studentsData.pagination.page} of {studentsData.pagination.totalPages} (10 per page)
              </span>
              <div className="dash__page-btns">
                <button
                  type="button"
                  className="dash__page-btn"
                  disabled={studentsData.pagination.page <= 1}
                  onClick={() => setStudentFilters({ ...studentFilters, page: studentFilters.page - 1 })}
                >
                  Previous
                </button>
                {Array.from({ length: studentsData.pagination.totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`dash__page-btn ${p === studentsData.pagination.page ? 'dash__page-btn--active' : ''}`}
                    onClick={() => setStudentFilters({ ...studentFilters, page: p })}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  className="dash__page-btn"
                  disabled={studentsData.pagination.page >= studentsData.pagination.totalPages}
                  onClick={() => setStudentFilters({ ...studentFilters, page: studentFilters.page + 1 })}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {selectedStudentProfile && (
            <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <Heading level="md">{selectedStudentProfile.student.full_name} ({selectedStudentProfile.student.student_code})</Heading>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button size="sm" variant="primary" onClick={() => downloadAuthFile(`/admin/students/${selectedStudentProfile.student.id}/pdf`, `student-${selectedStudentProfile.student.student_code}.pdf`).catch((e) => setError(e.message))}>
                    <FileText size={14} /> Download PDF
                  </Button>
                  <Button size="sm" variant="outline-light" onClick={() => setSelectedStudentProfile(null)}>Close</Button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.5rem', fontSize: '0.9rem' }}>
                <div><strong>Email:</strong> {selectedStudentProfile.student.email}</div>
                <div><strong>Phone:</strong> {selectedStudentProfile.student.phone || '-'}</div>
                <div><strong>College:</strong> {selectedStudentProfile.student.college_name}</div>
                <div><strong>Dept / Year / Sec:</strong> {selectedStudentProfile.student.department_code} • {selectedStudentProfile.student.academic_year_label} • Sec {selectedStudentProfile.student.section_label}</div>
                <div><strong>Batches:</strong> {selectedStudentProfile.student.batch_name}</div>
                <div><strong>Trainer:</strong> {selectedStudentProfile.student.trainer_name || 'Unassigned'}</div>
              </div>
            </div>
          )}
        </>
      )}

      {(tab === 'batches' || tab === 'assignments' || tab === 'pending-students') && (
        <AdminBatchPortalSection mode={tab} academic={academic} />
      )}

      {tab === 'events' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Create Event</Heading>
            <form onSubmit={handleCreateEvent} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.65rem' }}>
              <input className="dash__input" placeholder="Event Title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} required />
              <input className="dash__input" placeholder="Date (e.g. 24 Apr 2025)" value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} required />
              <input className="dash__input" placeholder="Venue" value={eventForm.venue} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} required />
              <input className="dash__input" placeholder="Description" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} required />
              <Button type="submit" variant="primary" size="sm">Create Event</Button>
            </form>
          </div>
          <div className="dash__panel">
            <div className="table-wrapper">
              <table className="data-table">
                <thead><tr><th>Title</th><th>Date</th><th>Venue</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td><strong>{ev.title}</strong></td>
                      <td>{ev.event_date}</td>
                      <td>{ev.venue}</td>
                      <td><Badge variant="orange">{ev.status}</Badge></td>
                      <td style={{ display: 'flex', gap: '0.4rem' }}>
                        <Button size="sm" variant="secondary" onClick={async () => { await apiRequest(`/admin/events/${ev.id}/status`, { method: 'PATCH', body: { status: ev.status === 'PUBLISHED' ? 'UNPUBLISHED' : 'PUBLISHED' } }); await loadTab(); }}>
                          {ev.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'posters' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>Upload Event Poster</Heading>
            <form onSubmit={handleUploadPoster} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <input className="dash__input" placeholder="Poster Title" value={posterForm.title} onChange={(e) => setPosterForm({ ...posterForm, title: e.target.value })} required />
              <input className="dash__input" placeholder="Subtitle" value={posterForm.subtitle} onChange={(e) => setPosterForm({ ...posterForm, subtitle: e.target.value })} />
              <select className="dash__select" value={posterForm.eventId} onChange={(e) => setPosterForm({ ...posterForm, eventId: e.target.value })}>
                <option value="">Link to Event (Optional)</option>
                {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
              </select>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => setPosterForm({ ...posterForm, file: e.target.files[0] })} required />
              <Button type="submit" variant="primary" size="sm">Upload Poster</Button>
            </form>
          </div>
          <div className="grid-3">
            {posters.map((p) => (
              <Card key={p.id} variant="ivory">
                <img src={resolveAssetUrl(p.image_url)} alt={p.title} style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: 'var(--radius-md)', marginBottom: '0.75rem', backgroundColor: 'var(--color-dark-graphite)' }} />
                <Heading level="sm">{p.title}</Heading>
                <Text tone="muted-light" style={{ fontSize: '0.85rem' }}>{p.event_title || p.subtitle}</Text>
              </Card>
            ))}
          </div>
        </>
      )}

      {(tab === 'assessments' || tab === 'approval') && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>
            {tab === 'approval' ? 'Mandatory Assessment Approval Queue' : 'All Assessments'}
          </Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Title</th><th>Batch</th><th>Trainer</th><th>Marks</th><th>Status</th><th>Review</th></tr></thead>
              <tbody>
                {assessments.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.title}</strong></td>
                    <td>{a.college_name} • {a.academic_year_label} • {a.department_code}-{a.section_label}</td>
                    <td>{a.trainer_name || 'Admin'}</td>
                    <td>{a.total_marks}</td>
                    <td><Badge variant="orange">{a.approval_status}</Badge></td>
                    <td style={{ display: 'flex', gap: '0.4rem' }}>
                      <Button size="sm" variant="primary" onClick={() => handleReviewAssessment(a.id, 'PUBLISH')}>Publish</Button>
                      <Button size="sm" variant="secondary" onClick={() => handleReviewAssessment(a.id, 'REJECT')}>Reject</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(tab === 'results' || tab === 'reports') && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>
            {tab === 'reports' ? 'Platform Performance Reports' : 'Student Results'}
          </Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Student</th><th>College &amp; Batch</th><th>Assessment</th><th>Score</th><th>Percentage</th><th>Status</th></tr></thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.student_code}</strong> — {r.student_name}</td>
                    <td>{r.college_name} ({r.department_code}-{r.section_label})</td>
                    <td>{r.assessment_title}</td>
                    <td>{r.marks_obtained} / {r.total_marks}</td>
                    <td><strong>{r.percentage}%</strong></td>
                    <td><Badge variant="orange">{r.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>System Notifications</Heading>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {notifications.map((n) => (
              <Card key={n.id} variant="dusty">
                <Badge variant="charcoal">{n.target_role}</Badge>
                <Heading level="sm" style={{ marginTop: '0.4rem' }}>{n.title}</Heading>
                <Text tone="muted-light" style={{ fontSize: '0.9rem' }}>{n.message}</Text>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>Security &amp; Administrative Audit Logs</Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Action</th><th>Actor</th><th>Role</th><th>Entity</th><th>Time</th></tr></thead>
              <tbody>
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td><strong>{l.action}</strong></td>
                    <td>{l.actor_email || 'System'}</td>
                    <td>{l.actor_role || '-'}</td>
                    <td>{l.entity_type} #{l.entity_id}</td>
                    <td>{new Date(l.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '0.5rem' }}>Platform Settings</Heading>
          <Text tone="muted-light">
            Default College: <strong>Dhaanish Chennai College of Engineering</strong>. All assessments require central admin approval before student publication.
          </Text>
        </div>
      )}

      {tab.startsWith('thinkathon-') && <AdminThinkathonSection mode={tab} />}
    </DashboardLayout>
  );
}
