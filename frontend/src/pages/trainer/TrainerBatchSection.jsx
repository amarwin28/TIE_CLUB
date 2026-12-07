import { useEffect, useState, useCallback } from 'react';
import { Download, Eye, FileText, UserPlus, RefreshCw, CheckCheck, Bell } from 'lucide-react';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { apiRequest, downloadAuthFile } from '../../services/api';

export function TrainerBatchSection({
  mode,
  selectedBatchId,
  onSelectBatch,
  onNotificationsChanged,
}) {
  const [batches, setBatches] = useState([]);
  const [batchDetails, setBatchDetails] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editStudentForm, setEditStudentForm] = useState({ fullName: '', phone: '' });

  const [addStudentForm, setAddStudentForm] = useState({
    fullName: '',
    registerNumber: '',
    email: '',
    phone: '',
  });

  const [submissions, setSubmissions] = useState([]);
  const [resubmitTarget, setResubmitTarget] = useState(null);
  const [resubmitForm, setResubmitForm] = useState({
    fullName: '',
    registerNumber: '',
    email: '',
    phone: '',
  });

  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBatchDetails = useCallback(async (bId, search = '') => {
    if (!bId) return;
    const res = await apiRequest(`/trainer/batches/${bId}?search=${encodeURIComponent(search)}`);
    setBatchDetails(res.data);
  }, []);

  const loadData = useCallback(async () => {
    setError('');
    try {
      if (mode === 'batches') {
        const res = await apiRequest('/trainer/batches');
        setBatches(res.data);
        const activeId = selectedBatchId || (res.data[0]?.batch_id ?? null);
        if (activeId) {
          if (!selectedBatchId) onSelectBatch(activeId);
          await loadBatchDetails(activeId, studentSearch);
        } else {
          setBatchDetails(null);
        }
      } else if (mode === 'pending-submissions') {
        const res = await apiRequest('/trainer/pending-submissions');
        setSubmissions(res.data);
      } else if (mode === 'notifications') {
        const res = await apiRequest('/trainer/notifications');
        setNotifications(res.data.items || []);
        if (onNotificationsChanged) onNotificationsChanged(res.data.unreadCount || 0);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [mode, selectedBatchId, studentSearch, onSelectBatch, loadBatchDetails, onNotificationsChanged]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBatchId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/trainer/batches/${selectedBatchId}/students/submit`, {
        method: 'POST',
        body: addStudentForm,
      });
      setNotice('Student submitted for Admin approval (Pending Approval).');
      setAddStudentForm({ fullName: '', registerNumber: '', email: '', phone: '' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenStudentProfile = async (studentId) => {
    try {
      const res = await apiRequest(`/trainer/students/${studentId}/profile`);
      setSelectedStudent(res.data);
      setEditStudentForm({
        fullName: res.data.student.full_name || '',
        phone: res.data.student.phone || '',
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    try {
      await apiRequest(`/trainer/students/${selectedStudent.student.id}`, {
        method: 'PUT',
        body: editStudentForm,
      });
      setNotice('Student details updated.');
      await handleOpenStudentProfile(selectedStudent.student.id);
      await loadBatchDetails(selectedBatchId, studentSearch);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResubmit = async (e) => {
    e.preventDefault();
    if (!resubmitTarget) return;
    try {
      await apiRequest(`/trainer/pending-submissions/${resubmitTarget.id}/resubmit`, {
        method: 'PUT',
        body: resubmitForm,
      });
      setNotice('Corrected student submission sent for Admin approval.');
      setResubmitTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenNotification = async (n) => {
    try {
      if (!n.is_read) {
        await apiRequest(`/trainer/notifications/${n.id}/read`, { method: 'PATCH' });
      }
      const targetBatchId = n.metadata?.batchId || (n.reference_type === 'training_batch' ? n.reference_id : null);
      if (targetBatchId) {
        onSelectBatch(targetBatchId, true);
      } else {
        await loadData();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      {error && <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)' }}>{error}</div>}
      {notice && <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>{notice}</div>}

      {mode === 'batches' && (
        <>
          <div className="dash__panel">
            <Heading level="md" style={{ marginBottom: '0.85rem' }}>
              My Assigned Training Batches ({batches.length})
            </Heading>
            <div className="grid-3">
              {batches.map((b) => {
                const isSelected = String(b.batch_id) === String(selectedBatchId);
                return (
                  <Card
                    key={b.batch_id}
                    variant={isSelected ? 'charcoal' : 'dusty'}
                    interactive
                    style={{
                      cursor: 'pointer',
                      border: isSelected ? '2px solid var(--color-orange)' : undefined,
                    }}
                    onClick={() => onSelectBatch(b.batch_id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <Badge variant="solid-orange">{b.batch_code}</Badge>
                      <span style={{ fontSize: '0.78rem', color: isSelected ? 'var(--color-dusty-white)' : 'var(--color-charcoal)' }}>
                        {b.approved_student_count} Approved • {b.pending_submission_count} Pending
                      </span>
                    </div>
                    <Heading level="sm" style={{ marginTop: '0.6rem', color: isSelected ? 'var(--color-warm-ivory)' : undefined }}>
                      {b.batch_name}
                    </Heading>
                    <Text
                      tone={isSelected ? 'muted-dark' : 'muted-light'}
                      style={{ fontSize: '0.85rem', marginTop: '0.3rem' }}
                    >
                      {b.college_name}
                    </Text>
                    <Text
                      tone={isSelected ? 'muted-dark' : 'muted-light'}
                      style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}
                    >
                      {b.department_code} • {b.academic_year_label} • Sec {b.section_label}
                    </Text>
                  </Card>
                );
              })}
              {batches.length === 0 && (
                <Text tone="muted-light">No training batches assigned to you yet.</Text>
              )}
            </div>
          </div>

          {batchDetails && (
            <>
              <div className="dash__panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div>
                    <Heading level="md">
                      {batchDetails.batch.batch_name} ({batchDetails.batch.batch_code})
                    </Heading>
                    <Text tone="muted-light" style={{ fontSize: '0.875rem' }}>
                      {batchDetails.batch.college_name} • {batchDetails.batch.department_name} • {batchDetails.batch.academic_year_label} • Section {batchDetails.batch.section_label}
                    </Text>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <input
                      className="dash__input"
                      placeholder="Search students in batch..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        downloadAuthFile(
                          `/trainer/batches/${batchDetails.batch.id}/export/xlsx`,
                          `batch-${batchDetails.batch.batch_code}-students.xlsx`
                        ).catch((e) => setError(e.message))
                      }
                    >
                      <Download size={14} /> Download Batch Excel
                    </Button>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table className="data-table">
                    <thead><tr><th>Register No</th><th>Full Name</th><th>Email</th><th>Phone</th><th>Actions</th></tr></thead>
                    <tbody>
                      {batchDetails.students.map((st) => (
                        <tr key={st.id}>
                          <td><strong>{st.student_code}</strong></td>
                          <td>{st.full_name}</td>
                          <td>{st.email}</td>
                          <td>{st.phone || '-'}</td>
                          <td style={{ display: 'flex', gap: '0.35rem' }}>
                            <button type="button" className="btn btn--ghost btn--sm" title="View / Edit Profile" onClick={() => handleOpenStudentProfile(st.id)}>
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              title="Download PDF"
                              onClick={() => downloadAuthFile(`/trainer/students/${st.id}/pdf`, `student-${st.student_code}.pdf`).catch((e) => setError(e.message))}
                            >
                              <FileText size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {batchDetails.students.length === 0 && (
                        <tr><td colSpan={5}>No approved students in this batch yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="dash__panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <UserPlus size={18} style={{ color: 'var(--color-orange)' }} />
                  <Heading level="sm">Add Student to {batchDetails.batch.batch_name} (Requires Admin Approval)</Heading>
                </div>
                <form onSubmit={handleAddStudentSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
                  <input className="dash__input" placeholder="Full Name" value={addStudentForm.fullName} onChange={(e) => setAddStudentForm({ ...addStudentForm, fullName: e.target.value })} required />
                  <input className="dash__input" placeholder="Register Number (e.g. TIE020)" value={addStudentForm.registerNumber} onChange={(e) => setAddStudentForm({ ...addStudentForm, registerNumber: e.target.value })} required />
                  <input className="dash__input" type="email" placeholder="Email Address" value={addStudentForm.email} onChange={(e) => setAddStudentForm({ ...addStudentForm, email: e.target.value })} required />
                  <input className="dash__input" placeholder="Phone Number" value={addStudentForm.phone} onChange={(e) => setAddStudentForm({ ...addStudentForm, phone: e.target.value })} />
                  <Button type="submit" variant="primary" size="sm">Submit for Approval</Button>
                </form>
              </div>
            </>
          )}

          {selectedStudent && (
            <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <Heading level="sm">{selectedStudent.student.full_name} ({selectedStudent.student.student_code})</Heading>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => downloadAuthFile(`/trainer/students/${selectedStudent.student.id}/pdf`, `student-${selectedStudent.student.student_code}.pdf`).catch((e) => setError(e.message))}
                  >
                    <FileText size={14} /> Download PDF
                  </Button>
                  <Button size="sm" variant="outline-light" onClick={() => setSelectedStudent(null)}>Close</Button>
                </div>
              </div>
              <form onSubmit={handleUpdateStudent} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.75rem' }}>
                <input className="dash__input" value={editStudentForm.fullName} onChange={(e) => setEditStudentForm({ ...editStudentForm, fullName: e.target.value })} placeholder="Full Name" required />
                <input className="dash__input" value={editStudentForm.phone} onChange={(e) => setEditStudentForm({ ...editStudentForm, phone: e.target.value })} placeholder="Phone" />
                <Button type="submit" variant="secondary" size="sm">Update Permitted Info</Button>
              </form>
            </div>
          )}
        </>
      )}

      {mode === 'pending-submissions' && (
        <div className="dash__panel">
          <Heading level="md" style={{ marginBottom: '1rem' }}>My Student Approval Submissions ({submissions.length})</Heading>
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr><th>Register No</th><th>Student</th><th>Batch</th><th>Status</th><th>Rejection Reason</th><th>Action</th></tr></thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.register_number}</strong></td>
                    <td>{s.full_name} ({s.email})</td>
                    <td>{s.batch_name}</td>
                    <td><Badge variant="orange">{s.status}</Badge></td>
                    <td>{s.rejection_reason || '-'}</td>
                    <td>
                      {s.status === 'REJECTED' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setResubmitTarget(s);
                            setResubmitForm({
                              fullName: s.full_name,
                              registerNumber: s.register_number,
                              email: s.email,
                              phone: s.phone || '',
                            });
                          }}
                        >
                          <RefreshCw size={14} /> Edit &amp; Resubmit
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {submissions.length === 0 && <tr><td colSpan={6}>No student submissions yet.</td></tr>}
              </tbody>
            </table>
          </div>

          {resubmitTarget && (
            <Card variant="dusty" style={{ marginTop: '1rem' }}>
              <Heading level="sm" style={{ marginBottom: '0.6rem' }}>Correct &amp; Resubmit: {resubmitTarget.register_number}</Heading>
              <form onSubmit={handleResubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem' }}>
                <input className="dash__input" value={resubmitForm.fullName} onChange={(e) => setResubmitForm({ ...resubmitForm, fullName: e.target.value })} required />
                <input className="dash__input" value={resubmitForm.registerNumber} onChange={(e) => setResubmitForm({ ...resubmitForm, registerNumber: e.target.value })} required />
                <input className="dash__input" type="email" value={resubmitForm.email} onChange={(e) => setResubmitForm({ ...resubmitForm, email: e.target.value })} required />
                <input className="dash__input" value={resubmitForm.phone} onChange={(e) => setResubmitForm({ ...resubmitForm, phone: e.target.value })} />
                <Button type="submit" variant="primary" size="sm">Resubmit</Button>
                <Button type="button" variant="outline-light" size="sm" onClick={() => setResubmitTarget(null)}>Cancel</Button>
              </form>
            </Card>
          )}
        </div>
      )}

      {mode === 'notifications' && (
        <div className="dash__panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Bell size={18} style={{ color: 'var(--color-orange)' }} />
              <Heading level="md">Notifications</Heading>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await apiRequest('/trainer/notifications/read-all', { method: 'PATCH' });
                await loadData();
              }}
            >
              <CheckCheck size={14} /> Mark All Read
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {notifications.map((n) => (
              <Card
                key={n.id}
                variant={n.is_read ? 'ivory' : 'dusty'}
                interactive
                style={{
                  cursor: 'pointer',
                  borderColor: !n.is_read ? 'var(--color-orange)' : undefined,
                }}
                onClick={() => handleOpenNotification(n)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Badge variant={n.is_read ? 'charcoal' : 'solid-orange'}>
                    {n.type || 'GENERAL'} {!n.is_read ? '• NEW' : ''}
                  </Badge>
                  <span style={{ fontSize: '0.78rem', color: 'var(--color-charcoal)' }}>
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </div>
                <Heading level="sm" style={{ marginTop: '0.45rem' }}>{n.title}</Heading>
                <Text tone="muted-light" style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>{n.message}</Text>
              </Card>
            ))}
            {notifications.length === 0 && <Text tone="muted-light">No notifications yet.</Text>}
          </div>
        </div>
      )}
    </>
  );
}
