import { useEffect, useState, useCallback } from 'react';
import { Eye, Check, X, Trash2, Edit3, History } from 'lucide-react';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { apiRequest } from '../../services/api';

export function AdminBatchPortalSection({ mode, academic }) {
  const [batches, setBatches] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [history, setHistory] = useState([]);
  const [pendingList, setPendingList] = useState([]);
  const [selectedBatchDetails, setSelectedBatchDetails] = useState(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Batch creation / edit form
  const [batchForm, setBatchForm] = useState({
    batchName: '',
    batchCode: '',
    collegeId: '',
    departmentId: '',
    academicYearId: '',
    sectionId: '',
  });
  const [editingBatchId, setEditingBatchId] = useState(null);

  // 8-Step Trainer Assignment Portal state
  const [assignForm, setAssignForm] = useState({
    trainerId: '',
    collegeId: '',
    departmentId: '',
    academicYearId: '',
    sectionId: '',
    batchMode: 'existing', // 'existing' | 'new'
    batchId: '',
    newBatchName: '',
    newBatchCode: '',
    adminMessage: '',
  });
  const [assignFilters, setAssignFilters] = useState({
    search: '',
    trainerId: '',
    collegeId: '',
    departmentId: '',
    academicYearId: '',
    sectionId: '',
    batchId: '',
  });
  const [reassignTarget, setReassignTarget] = useState(null);
  const [reassignTrainerId, setReassignTrainerId] = useState('');
  const [reassignMsg, setReassignMsg] = useState('');

  // Pending approval filter & reject reason
  const [pendingStatusFilter, setPendingStatusFilter] = useState('PENDING_APPROVAL');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      if (mode === 'batches') {
        const [bRes, tRes] = await Promise.all([
          apiRequest('/admin/batches'),
          apiRequest('/admin/trainers'),
        ]);
        setBatches(bRes.data);
        setTrainers(tRes.data);
      } else if (mode === 'assignments') {
        const qs = new URLSearchParams();
        Object.entries(assignFilters).forEach(([k, v]) => {
          if (v) qs.set(k, v);
        });
        const [bRes, tRes, aRes, hRes] = await Promise.all([
          apiRequest('/admin/batches'),
          apiRequest('/admin/trainers'),
          apiRequest(`/admin/batch-assignments?${qs.toString()}`),
          apiRequest('/admin/batch-assignments/history'),
        ]);
        setBatches(bRes.data);
        setTrainers(tRes.data);
        setAssignments(aRes.data);
        setHistory(hRes.data);
      } else if (mode === 'pending-students') {
        const qs = pendingStatusFilter ? `?status=${pendingStatusFilter}` : '';
        const res = await apiRequest(`/admin/pending-students${qs}`);
        setPendingList(res.data);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [mode, assignFilters, pendingStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      if (editingBatchId) {
        await apiRequest(`/admin/batches/${editingBatchId}`, {
          method: 'PUT',
          body: { batchName: batchForm.batchName, batchCode: batchForm.batchCode },
        });
        setNotice('Training batch updated.');
        setEditingBatchId(null);
      } else {
        await apiRequest('/admin/batches', { method: 'POST', body: batchForm });
        setNotice('Training batch created.');
      }
      setBatchForm({ batchName: '', batchCode: '', collegeId: '', departmentId: '', academicYearId: '', sectionId: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openBatchDetails = async (batchId) => {
    try {
      const res = await apiRequest(`/admin/batches/${batchId}`);
      setSelectedBatchDetails(res.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      let targetBatchId = assignForm.batchId;
      if (assignForm.batchMode === 'new') {
        const createdBatch = await apiRequest('/admin/batches', {
          method: 'POST',
          body: {
            batchName: assignForm.newBatchName,
            batchCode: assignForm.newBatchCode,
            collegeId: assignForm.collegeId,
            departmentId: assignForm.departmentId,
            academicYearId: assignForm.academicYearId,
            sectionId: assignForm.sectionId,
          },
        });
        targetBatchId = createdBatch.data.id;
      }

      await apiRequest('/admin/batch-assignments', {
        method: 'POST',
        body: {
          trainerId: Number(assignForm.trainerId),
          batchId: Number(targetBatchId),
          adminMessage: assignForm.adminMessage || undefined,
        },
      });
      setNotice('Trainer assigned to batch and notified.');
      setAssignForm({ ...assignForm, batchId: '', newBatchName: '', newBatchCode: '', adminMessage: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReassignSubmit = async (e) => {
    e.preventDefault();
    if (!reassignTarget) return;
    try {
      await apiRequest(`/admin/batch-assignments/${reassignTarget.id}`, {
        method: 'PUT',
        body: {
          trainerId: reassignTrainerId ? Number(reassignTrainerId) : reassignTarget.trainer_id,
          adminMessage: reassignMsg || undefined,
        },
      });
      setNotice('Assignment updated and trainers notified.');
      setReassignTarget(null);
      setReassignTrainerId('');
      setReassignMsg('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveAssignment = async (id, label) => {
    if (!window.confirm(`Remove active assignment for "${label}"? Historical records will be preserved.`)) return;
    try {
      await apiRequest(`/admin/batch-assignments/${id}`, { method: 'DELETE' });
      setNotice('Assignment removed and history preserved.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleApproveSubmission = async (id) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/admin/pending-students/${id}/approve`, { method: 'POST' });
      setNotice('Student approved and added to batch.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRejectSubmission = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await apiRequest(`/admin/pending-students/${rejectTarget.id}/reject`, {
        method: 'POST',
        body: { rejectionReason: rejectReason },
      });
      setNotice('Submission rejected with reason and trainer notified.');
      setRejectTarget(null);
      setRejectReason('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const scopedDepartments = academic.departments.filter(
    (d) => !assignForm.collegeId || String(d.college_id) === String(assignForm.collegeId)
  );
  const batchFormDepartments = academic.departments.filter(
    (d) => !batchForm.collegeId || String(d.college_id) === String(batchForm.collegeId)
  );
  const matchingExistingBatches = batches.filter(
    (b) =>
      (!assignForm.collegeId || String(b.college_id) === String(assignForm.collegeId)) &&
      (!assignForm.departmentId || String(b.department_id) === String(assignForm.departmentId)) &&
      (!assignForm.academicYearId || String(b.academic_year_id) === String(assignForm.academicYearId)) &&
      (!assignForm.sectionId || String(b.section_id) === String(assignForm.sectionId))
  );

  return (
    <>
      {error && <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)' }}>{error}</div>}
      {notice && <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>{notice}</div>}

      {mode === 'batches' && (
        <>
          <div className="dash__panel">
            <Heading level="sm" style={{ marginBottom: '0.75rem' }}>
              {editingBatchId ? 'Edit Training Batch' : 'Create Training Batch'}
            </Heading>
            <form onSubmit={handleSaveBatch} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.65rem' }}>
              <input className="dash__input" placeholder="Batch Name (e.g. CSE-A Comm 2026)" value={batchForm.batchName} onChange={(e) => setBatchForm({ ...batchForm, batchName: e.target.value })} required />
              <input className="dash__input" placeholder="Batch Code (e.g. DCCE-CSE-A-26)" value={batchForm.batchCode} onChange={(e) => setBatchForm({ ...batchForm, batchCode: e.target.value })} required />
              {!editingBatchId && (
                <>
                  <select className="dash__select" value={batchForm.collegeId} onChange={(e) => setBatchForm({ ...batchForm, collegeId: e.target.value, departmentId: '' })} required>
                    <option value="">College</option>
                    {academic.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select className="dash__select" value={batchForm.departmentId} onChange={(e) => setBatchForm({ ...batchForm, departmentId: e.target.value })} required>
                    <option value="">Department</option>
                    {batchFormDepartments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
                  </select>
                  <select className="dash__select" value={batchForm.academicYearId} onChange={(e) => setBatchForm({ ...batchForm, academicYearId: e.target.value })} required>
                    <option value="">Academic Year</option>
                    {academic.academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                  </select>
                  <select className="dash__select" value={batchForm.sectionId} onChange={(e) => setBatchForm({ ...batchForm, sectionId: e.target.value })} required>
                    <option value="">Section</option>
                    {academic.sections.map((s) => <option key={s.id} value={s.id}>Sec {s.label}</option>)}
                  </select>
                </>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button type="submit" variant="primary" size="sm">{editingBatchId ? 'Update Batch' : 'Create Batch'}</Button>
                {editingBatchId && (
                  <Button type="button" variant="outline-light" size="sm" onClick={() => setEditingBatchId(null)}>Cancel</Button>
                )}
              </div>
            </form>
          </div>

          <div className="dash__panel">
            <Heading level="md" style={{ marginBottom: '1rem' }}>Training Batches ({batches.length})</Heading>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr><th>Code</th><th>Batch Name</th><th>College</th><th>Scope</th><th>Trainers</th><th>Students</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id}>
                      <td><strong>{b.batch_code}</strong></td>
                      <td>{b.batch_name}</td>
                      <td>{b.college_name}</td>
                      <td>{b.academic_year_label} • {b.department_code} • Sec {b.section_label}</td>
                      <td>{(b.trainers || []).map((t) => t.full_name).join(', ') || 'Unassigned'}</td>
                      <td><strong>{b.student_count}</strong></td>
                      <td style={{ display: 'flex', gap: '0.35rem' }}>
                        <button type="button" className="btn btn--ghost btn--sm" title="View Batch" onClick={() => openBatchDetails(b.id)}>
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="Edit Batch"
                          onClick={() => {
                            setEditingBatchId(b.id);
                            setBatchForm({ ...batchForm, batchName: b.batch_name, batchCode: b.batch_code });
                          }}
                        >
                          <Edit3 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {batches.length === 0 && <tr><td colSpan={7}>No training batches created yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {selectedBatchDetails && (
            <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <Heading level="sm">
                  {selectedBatchDetails.batch.batch_name} ({selectedBatchDetails.batch.batch_code})
                </Heading>
                <Button size="sm" variant="outline-light" onClick={() => setSelectedBatchDetails(null)}>Close</Button>
              </div>
              <Text tone="muted-light" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                {selectedBatchDetails.batch.college_name} • {selectedBatchDetails.batch.department_name} • {selectedBatchDetails.batch.academic_year_label} • Section {selectedBatchDetails.batch.section_label}
              </Text>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead><tr><th>Register No</th><th>Student Name</th><th>Email</th><th>Phone</th></tr></thead>
                  <tbody>
                    {selectedBatchDetails.students.map((st) => (
                      <tr key={st.id}>
                        <td><strong>{st.student_code}</strong></td>
                        <td>{st.full_name}</td>
                        <td>{st.email}</td>
                        <td>{st.phone || '-'}</td>
                      </tr>
                    ))}
                    {selectedBatchDetails.students.length === 0 && (
                      <tr><td colSpan={4}>No approved students in this batch yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {mode === 'assignments' && (
        <>
          <div className="dash__panel">
            <Heading level="md" style={{ marginBottom: '0.75rem' }}>
              Trainer Assignment Portal (Step-by-Step)
            </Heading>
            <form onSubmit={handleAssignSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
              <select className="dash__select" value={assignForm.trainerId} onChange={(e) => setAssignForm({ ...assignForm, trainerId: e.target.value })} required>
                <option value="">1. Select Trainer</option>
                {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name} ({t.email})</option>)}
              </select>
              <select className="dash__select" value={assignForm.collegeId} onChange={(e) => setAssignForm({ ...assignForm, collegeId: e.target.value, departmentId: '', batchId: '' })} required>
                <option value="">2. Select College</option>
                {academic.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="dash__select" value={assignForm.departmentId} onChange={(e) => setAssignForm({ ...assignForm, departmentId: e.target.value, batchId: '' })} required>
                <option value="">3. Select Department</option>
                {scopedDepartments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
              </select>
              <select className="dash__select" value={assignForm.academicYearId} onChange={(e) => setAssignForm({ ...assignForm, academicYearId: e.target.value, batchId: '' })} required>
                <option value="">4. Select Academic Year</option>
                {academic.academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <select className="dash__select" value={assignForm.sectionId} onChange={(e) => setAssignForm({ ...assignForm, sectionId: e.target.value, batchId: '' })} required>
                <option value="">5. Select Section</option>
                {academic.sections.map((s) => <option key={s.id} value={s.id}>Section {s.label}</option>)}
              </select>
              <select className="dash__select" value={assignForm.batchMode} onChange={(e) => setAssignForm({ ...assignForm, batchMode: e.target.value })}>
                <option value="existing">6a. Existing Batch</option>
                <option value="new">6b. Create New Batch</option>
              </select>

              {assignForm.batchMode === 'existing' ? (
                <select className="dash__select" value={assignForm.batchId} onChange={(e) => setAssignForm({ ...assignForm, batchId: e.target.value })} required>
                  <option value="">7. Select Batch</option>
                  {matchingExistingBatches.map((b) => (
                    <option key={b.id} value={b.id}>{b.batch_name} ({b.batch_code})</option>
                  ))}
                </select>
              ) : (
                <>
                  <input className="dash__input" placeholder="7a. New Batch Name" value={assignForm.newBatchName} onChange={(e) => setAssignForm({ ...assignForm, newBatchName: e.target.value })} required />
                  <input className="dash__input" placeholder="7b. New Batch Code" value={assignForm.newBatchCode} onChange={(e) => setAssignForm({ ...assignForm, newBatchCode: e.target.value })} required />
                </>
              )}

              <input className="dash__input" placeholder="Optional Admin Message" value={assignForm.adminMessage} onChange={(e) => setAssignForm({ ...assignForm, adminMessage: e.target.value })} />
              <Button type="submit" variant="primary" size="sm">8. Save Assignment</Button>
            </form>
          </div>

          <div className="dash__panel">
            <Heading level="md" style={{ marginBottom: '0.75rem' }}>Active Batch Assignments ({assignments.length})</Heading>
            <div className="dash__filters">
              <input className="dash__input" placeholder="Search trainer, batch, college..." value={assignFilters.search} onChange={(e) => setAssignFilters({ ...assignFilters, search: e.target.value })} />
              <select className="dash__select" value={assignFilters.trainerId} onChange={(e) => setAssignFilters({ ...assignFilters, trainerId: e.target.value })}>
                <option value="">All Trainers</option>
                {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
              <select className="dash__select" value={assignFilters.collegeId} onChange={(e) => setAssignFilters({ ...assignFilters, collegeId: e.target.value })}>
                <option value="">All Colleges</option>
                {academic.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="dash__select" value={assignFilters.batchId} onChange={(e) => setAssignFilters({ ...assignFilters, batchId: e.target.value })}>
                <option value="">All Batches</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_name}</option>)}
              </select>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead><tr><th>Trainer</th><th>Batch</th><th>College &amp; Scope</th><th>Students</th><th>Assigned</th><th>Actions</th></tr></thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.trainer_name}</strong></td>
                      <td>{a.batch_name} ({a.batch_code})</td>
                      <td>{a.college_name} • {a.academic_year_label} • {a.department_code}-{a.section_label}</td>
                      <td>{a.student_count}</td>
                      <td>{new Date(a.assigned_at).toLocaleDateString()}</td>
                      <td style={{ display: 'flex', gap: '0.35rem' }}>
                        <Button size="sm" variant="secondary" onClick={() => { setReassignTarget(a); setReassignTrainerId(String(a.trainer_id)); setReassignMsg(a.admin_message || ''); }}>
                          Reassign / Edit
                        </Button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleRemoveAssignment(a.id, `${a.trainer_name} -> ${a.batch_name}`)}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {assignments.length === 0 && <tr><td colSpan={6}>No active batch assignments found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {reassignTarget && (
            <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
              <Heading level="sm" style={{ marginBottom: '0.75rem' }}>
                Edit / Reassign Batch: {reassignTarget.batch_name}
              </Heading>
              <form onSubmit={handleReassignSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <select className="dash__select" value={reassignTrainerId} onChange={(e) => setReassignTrainerId(e.target.value)} required>
                  {trainers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                </select>
                <input className="dash__input" placeholder="Admin Message" value={reassignMsg} onChange={(e) => setReassignMsg(e.target.value)} />
                <Button type="submit" variant="primary" size="sm">Save Changes</Button>
                <Button type="button" variant="outline-light" size="sm" onClick={() => setReassignTarget(null)}>Cancel</Button>
              </form>
            </div>
          )}

          <div className="dash__panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <History size={18} style={{ color: 'var(--color-orange)' }} />
              <Heading level="sm">Assignment History (Append-Only)</Heading>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead><tr><th>Action</th><th>Trainer</th><th>Batch</th><th>Scope</th><th>Note</th><th>Date</th></tr></thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td><Badge variant="orange">{h.action}</Badge></td>
                      <td>{h.trainer_name}</td>
                      <td>{h.batch_name}</td>
                      <td>{h.college_name} • {h.department_code}-{h.section_label}</td>
                      <td>{h.admin_message || '-'}</td>
                      <td>{new Date(h.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {history.length === 0 && <tr><td colSpan={6}>No assignment history recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {mode === 'pending-students' && (
        <div className="dash__panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <Heading level="md">Pending Student Approvals ({pendingList.length})</Heading>
            <select className="dash__select" value={pendingStatusFilter} onChange={(e) => setPendingStatusFilter(e.target.value)}>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="">All Submissions</option>
            </select>
          </div>

          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr><th>Register No</th><th>Student Name</th><th>Email / Phone</th><th>Batch &amp; College</th><th>Submitted By</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {pendingList.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.register_number}</strong>
                      {p.has_existing_student_match && p.status === 'PENDING_APPROVAL' && (
                        <div><Badge variant="charcoal">Existing Match</Badge></div>
                      )}
                    </td>
                    <td>{p.full_name}</td>
                    <td>
                      <div>{p.email}</div>
                      <div style={{ fontSize: '0.78rem' }}>{p.phone || '-'}</div>
                    </td>
                    <td>{p.batch_name} ({p.college_name} • {p.department_code}-{p.section_label})</td>
                    <td>{p.trainer_name}</td>
                    <td>
                      <Badge variant="orange">{p.status}</Badge>
                      {p.rejection_reason && (
                        <div style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>{p.rejection_reason}</div>
                      )}
                    </td>
                    <td style={{ display: 'flex', gap: '0.35rem' }}>
                      {p.status === 'PENDING_APPROVAL' && (
                        <>
                          <Button size="sm" variant="primary" onClick={() => handleApproveSubmission(p.id)}>
                            <Check size={14} /> Approve
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => { setRejectTarget(p); setRejectReason(''); }}>
                            <X size={14} /> Reject
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {pendingList.length === 0 && <tr><td colSpan={7}>No student submissions in this filter.</td></tr>}
              </tbody>
            </table>
          </div>

          {rejectTarget && (
            <Card variant="dusty" style={{ marginTop: '1rem' }}>
              <Heading level="sm" style={{ marginBottom: '0.5rem' }}>
                Reject Submission: {rejectTarget.full_name} ({rejectTarget.register_number})
              </Heading>
              <form onSubmit={handleRejectSubmission} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <input
                  className="dash__input"
                  style={{ flex: 1, minWidth: '240px' }}
                  placeholder="Enter rejection reason for trainer..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  required
                />
                <Button type="submit" variant="primary" size="sm">Confirm Reject</Button>
                <Button type="button" variant="outline-light" size="sm" onClick={() => setRejectTarget(null)}>Cancel</Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
