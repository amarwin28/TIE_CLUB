import { useEffect, useState, useCallback } from 'react';
import { Download, Eye, Check, X } from 'lucide-react';
import { Button, Badge, Card, Heading, Text } from '../../components/ui';
import { apiRequest, downloadAuthFile, getToken } from '../../services/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function AdminThinkathonSection({ mode }) {
  const [overview, setOverview] = useState(null);
  const [regData, setRegData] = useState({
    items: [],
    cities: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
  const [filters, setFilters] = useState({
    page: 1,
    search: '',
    city: '',
    participantType: '',
    status: '',
  });
  const [selectedReg, setSelectedReg] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      if (mode === 'thinkathon-overview' || mode === 'thinkathon-reports') {
        const res = await apiRequest('/admin/thinkathon/overview');
        setOverview(res.data);
      }
      if (mode === 'thinkathon-registrations' || mode === 'thinkathon-reports') {
        const qs = new URLSearchParams();
        qs.set('page', String(filters.page));
        if (filters.search) qs.set('search', filters.search);
        if (filters.city) qs.set('city', filters.city);
        if (filters.participantType) qs.set('participantType', filters.participantType);
        if (filters.status) qs.set('status', filters.status);

        const res = await apiRequest(`/admin/thinkathon/registrations?${qs.toString()}`);
        setRegData(res.data);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [mode, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (id, status) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/admin/thinkathon/registrations/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice(`Registration marked ${status}.`);
      if (selectedReg && selectedReg.id === id) {
        setSelectedReg({ ...selectedReg, status });
      }
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportCsv = async () => {
    try {
      const qs = new URLSearchParams();
      if (filters.search) qs.set('search', filters.search);
      if (filters.city) qs.set('city', filters.city);
      if (filters.participantType) qs.set('participantType', filters.participantType);
      if (filters.status) qs.set('status', filters.status);

      const res = await fetch(`${API_BASE}/admin/thinkathon/registrations/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error('Failed to export CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'thinkathon-registrations.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      {error && (
        <div className="dash__panel" style={{ borderColor: 'var(--color-deep-orange)' }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
          {notice}
        </div>
      )}

      {(mode === 'thinkathon-overview' || mode === 'thinkathon-reports') && overview && (
        <>
          <div className="dash__stats-grid">
            <div className="dash__stat-card">
              <div>
                <div className="dash__stat-value">{overview.totalRegistrations}</div>
                <div className="dash__stat-label">Total Thinkathon Registrations</div>
              </div>
            </div>
            {(overview.byParticipantType || []).map((t) => (
              <div key={t.participant_type} className="dash__stat-card">
                <div>
                  <div className="dash__stat-value">{t.count}</div>
                  <div className="dash__stat-label">{t.participant_type}s</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            <div className="dash__panel">
              <Heading level="sm" style={{ marginBottom: '0.75rem' }}>
                Registrations by Status
              </Heading>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                {(overview.byStatus || []).map((s) => (
                  <Card key={s.status} variant="dusty">
                    <Badge variant="orange">{s.status}</Badge>
                    <Heading level="md" style={{ marginTop: '0.4rem' }}>{s.count}</Heading>
                  </Card>
                ))}
              </div>
            </div>

            <div className="dash__panel">
              <Heading level="sm" style={{ marginBottom: '0.75rem' }}>
                Top Participating Cities
              </Heading>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead><tr><th>City</th><th>Registrations</th></tr></thead>
                  <tbody>
                    {(overview.topCities || []).map((c) => (
                      <tr key={c.city}>
                        <td>{c.city}</td>
                        <td><strong>{c.count}</strong></td>
                      </tr>
                    ))}
                    {(!overview.topCities || overview.topCities.length === 0) && (
                      <tr><td colSpan={2}>No registrations yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {(mode === 'thinkathon-registrations' || mode === 'thinkathon-reports') && (
        <div className="dash__panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <Heading level="md">
                {mode === 'thinkathon-reports' ? 'Thinkathon Registration Report' : 'Thinkathon Registrations'} ({regData.pagination.total})
              </Heading>
              <Text tone="muted-light" style={{ fontSize: '0.85rem' }}>
                THE INDIAN THINKATHON — 15–20 February 2027 • Chennai
              </Text>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" onClick={async () => {
                try {
                  const qs = new URLSearchParams();
                  if (filters.search) qs.set('search', filters.search);
                  if (filters.city) qs.set('city', filters.city);
                  if (filters.participantType) qs.set('participantType', filters.participantType);
                  if (filters.status) qs.set('status', filters.status);
                  await downloadAuthFile(`/admin/thinkathon/registrations/export/xlsx?${qs.toString()}`, 'event-registrations.xlsx');
                } catch (err) {
                  setError(err.message);
                }
              }}>
                <Download size={15} />
                Export Excel (.xlsx)
              </Button>
              <Button variant="secondary" size="sm" onClick={handleExportCsv}>
                <Download size={15} />
                Export CSV
              </Button>
            </div>
          </div>

          <div className="dash__filters">
            <input
              className="dash__input"
              placeholder="Search name, email, institution, or ref..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, page: 1, search: e.target.value })}
            />
            <select
              className="dash__select"
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, page: 1, city: e.target.value })}
            >
              <option value="">All Cities</option>
              {regData.cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              className="dash__select"
              value={filters.participantType}
              onChange={(e) => setFilters({ ...filters, page: 1, participantType: e.target.value })}
            >
              <option value="">All Participant Types</option>
              <option value="Student">Student</option>
              <option value="Faculty">Faculty</option>
              <option value="Other">Other</option>
            </select>
            <select
              className="dash__select"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, page: 1, status: e.target.value })}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>

          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Participant</th>
                  <th>Institution</th>
                  <th>City</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {regData.items.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.registration_reference}</strong></td>
                    <td>
                      <div>{r.full_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-charcoal)' }}>{r.email}</div>
                    </td>
                    <td>{r.institution}</td>
                    <td>{r.city}</td>
                    <td>{r.participant_type}</td>
                    <td><Badge variant="orange">{r.status}</Badge></td>
                    <td style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        title="View Details"
                        onClick={() => setSelectedReg(r)}
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        title="Approve"
                        onClick={() => handleStatusChange(r.id, 'APPROVED')}
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        title="Reject"
                        onClick={() => handleStatusChange(r.id, 'REJECTED')}
                      >
                        <X size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
                {regData.items.length === 0 && (
                  <tr><td colSpan={7}>No Thinkathon registrations found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="dash__pagination">
            <span style={{ fontSize: '0.85rem' }}>
              Page {regData.pagination.page} of {regData.pagination.totalPages} (10 per page)
            </span>
            <div className="dash__page-btns">
              <button
                type="button"
                className="dash__page-btn"
                disabled={regData.pagination.page <= 1}
                onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              >
                Previous
              </button>
              <button
                type="button"
                className="dash__page-btn"
                disabled={regData.pagination.page >= regData.pagination.totalPages}
                onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedReg && (
        <div className="dash__panel" style={{ borderColor: 'var(--color-orange)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <Heading level="sm">Registration Details — {selectedReg.registration_reference}</Heading>
            <Button size="sm" variant="outline-light" onClick={() => setSelectedReg(null)}>
              Close
            </Button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem', fontSize: '0.9rem' }}>
            <div><strong>Full Name:</strong> {selectedReg.full_name}</div>
            <div><strong>Institution:</strong> {selectedReg.institution}</div>
            <div><strong>City:</strong> {selectedReg.city}</div>
            <div><strong>Email:</strong> {selectedReg.email}</div>
            <div><strong>Phone:</strong> {selectedReg.phone}</div>
            <div><strong>Participant Type:</strong> {selectedReg.participant_type}</div>
            <div><strong>Status:</strong> {selectedReg.status}</div>
            <div><strong>Registered At:</strong> {new Date(selectedReg.created_at).toLocaleString()}</div>
          </div>
        </div>
      )}
    </>
  );
}
