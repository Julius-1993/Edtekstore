import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { PageHeader, LoadingSpinner, StatusBadge } from '../components/shared';
import toast from 'react-hot-toast';
import { Plus, RefreshCw, Wrench, Search, ClipboardList } from 'lucide-react';

const initial = {
  itemName: '',
  serialNumber: '',
  organization: '',
  dateReturned: new Date().toISOString().slice(0, 10),
  returnType: 'loan',
  category: 'board',
  repairReason: 'screen_issues',
  conditionNote: '',
};

const statusLabel = (s) =>
  ({
    waiting: 'Waiting',
    accepted: 'Accepted',
    under_repair: 'Under Repair',
    fully_repaired: 'Fully Repaired',
    sent_out: 'Sent Out',
  }[s] || s);

export default function ReturnsPage() {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(initial);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [report, setReport] = useState({
    diagnosis: '',
    status: 'in_progress',
    dateRepaired: '',
    dateSentBack: '',
    technicianName: user?.name || '',
    notes: '',
  });

  const canManage = ['admin', 'storekeeper', 'sales'].includes(user?.role);
  const canRepair = ['admin', 'technical'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/returns', {
        params: { q: query, returnType: typeFilter, status: statusFilter, limit: 100 },
      });
      setRows(r.data.returns || []);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not load returns');
    } finally {
      setLoading(false);
    }
  }, [query, typeFilter, statusFilter]);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setDetail(null);
      return;
    }
    try {
      const r = await api.get(`/returns/${id}`);
      setDetail(r.data.return);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not load return');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (detail) {
      setEditForm({
        itemName: detail.itemName,
        organization: detail.organization,
        dateReturned: detail.dateReturned?.slice(0, 10),
        repairReason: detail.repairReason || '',
        conditionNote: detail.conditionNote || '',
      });
    }
  }, [detail]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/returns', form);
      toast.success(
        form.returnType === 'loan'
          ? 'Loan return added to available stock'
          : 'Repair return recorded under repair'
      );
      setShow(false);
      setForm(initial);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not create return');
    }
  };

  const accept = async () => {
    try {
      await api.put(`/returns/${id}/accept`);
      toast.success('Repair accepted');
      loadDetail();
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not accept');
    }
  };

  const decline = async () => {
    try {
      await api.put(`/returns/${id}/decline`, { notes: 'Declined by Technical' });
      toast.success('Decline recorded');
      loadDetail();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not decline');
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/returns/${id}`, editForm);
      toast.success('Return updated');
      setEditing(false);
      loadDetail();
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not update return');
    }
  };

  const archive = async () => {
    if (!window.confirm('Archive this repair record? Its audit history will be retained.')) return;
    try {
      await api.delete(`/returns/${id}`);
      toast.success('Return record archived');
      navigate('/returns');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not archive');
    }
  };

  const addReport = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/returns/${id}/reports`, report);
      toast.success('Technical report saved');
      loadDetail();
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not save report');
    }
  };

  // ---------------- DETAIL VIEW ----------------
  if (id) {
    return (
      <div className="fade-up space-y-5 px-3">
        <PageHeader
          title="Return / Repair Details"
          subtitle={detail?.serialNumber || 'Loading record'}
          action={
            <button
              className="btn btn-ghost"
              onClick={() => navigate(user?.role === 'technical' ? '/' : '/returns')}
            >
              Back to board
            </button>
          }
        />

        {!detail ? (
          <LoadingSpinner />
        ) : (
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Details Card */}
            <section className="card-pad space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-lg">{detail.itemName}</h2>
                {canManage && detail.status !== 'sent_out' && (
                  <button className="btn btn-sm btn-outline" onClick={() => setEditing((v) => !v)}>
                    {editing ? 'Cancel edit' : 'Edit details'}
                  </button>
                )}
              </div>

              {editing ? (
                <form onSubmit={saveEdit} className="space-y-3">
                  <input
                    className="input input-bordered w-full"
                    value={editForm.itemName}
                    onChange={(e) => setEditForm({ ...editForm, itemName: e.target.value })}
                  />
                  <input
                    className="input input-bordered w-full"
                    value={editForm.organization}
                    onChange={(e) => setEditForm({ ...editForm, organization: e.target.value })}
                  />
                  <input
                    type="date"
                    className="input input-bordered w-full"
                    value={editForm.dateReturned}
                    onChange={(e) => setEditForm({ ...editForm, dateReturned: e.target.value })}
                  />
                  <select
                    className="select select-bordered w-full"
                    value={editForm.repairReason}
                    onChange={(e) => setEditForm({ ...editForm, repairReason: e.target.value })}
                  >
                    <option value="screen_issues">Screen issues</option>
                    <option value="power_issues">Power issues</option>
                    <option value="backlight_issue">Backlight issue</option>
                    <option value="damage">Damage</option>
                    <option value="other">Other</option>
                  </select>
                  <textarea
                    className="textarea textarea-bordered w-full"
                    value={editForm.conditionNote}
                    onChange={(e) => setEditForm({ ...editForm, conditionNote: e.target.value })}
                  />
                  <button className="btn btn-primary text-white">Save changes</button>
                </form>
              ) : (
                <>
                  <p><b>Serial:</b> {detail.serialNumber}</p>
                  <p><b>School / Company:</b> {detail.organization}</p>
                  <p><b>Return type:</b> {detail.returnType}</p>
                  <p>
                    <b>Reason / condition:</b> {detail.repairReason || '—'} · {detail.conditionNote}
                  </p>
                  <p><b>Status:</b> {statusLabel(detail.status)}</p>
                  <p><b>Received by:</b> {detail.receivedBy?.name}</p>
                </>
              )}

              {canRepair && detail.status === 'waiting' && (
                <div className="flex gap-2">
                  <button className="btn btn-primary text-white" onClick={accept}>
                    Accept repair
                  </button>
                  <button className="btn btn-outline" onClick={decline}>
                    Decline
                  </button>
                </div>
              )}

              {user?.role === 'admin' && detail.returnType === 'repair' && (
                <button className="btn btn-error btn-outline btn-sm" onClick={archive}>
                  Archive record
                </button>
              )}
            </section>

            {/* Technical Report Card */}
            <section className="card-pad">
              <h3 className="font-bold mb-3">Technical repair report</h3>
              {canRepair ? (
                <form onSubmit={addReport} className="space-y-3">
                  <textarea
                    className="textarea textarea-bordered w-full"
                    placeholder="Diagnosis"
                    value={report.diagnosis}
                    onChange={(e) => setReport({ ...report, diagnosis: e.target.value })}
                  />
                  <select
                    className="select select-bordered w-full"
                    value={report.status}
                    onChange={(e) => setReport({ ...report, status: e.target.value })}
                  >
                    <option value="in_progress">In Progress</option>
                    <option value="fully_repaired">Fully Repaired</option>
                    <option value="sent_out">Sent Out (only after fully repaired)</option>
                  </select>
                  <input
                    className="input input-bordered w-full"
                    placeholder="Technician name"
                    value={report.technicianName}
                    onChange={(e) => setReport({ ...report, technicianName: e.target.value })}
                  />
                  <input
                    type="date"
                    className="input input-bordered w-full"
                    value={report.dateRepaired}
                    onChange={(e) => setReport({ ...report, dateRepaired: e.target.value })}
                  />
                  <input
                    type="date"
                    className="input input-bordered w-full"
                    value={report.dateSentBack}
                    onChange={(e) => setReport({ ...report, dateSentBack: e.target.value })}
                  />
                  <textarea
                    className="textarea textarea-bordered w-full"
                    placeholder="Technician notes"
                    value={report.notes}
                    onChange={(e) => setReport({ ...report, notes: e.target.value })}
                  />
                  <button className="btn btn-primary text-white">Save report</button>
                </form>
              ) : (
                <p className="text-sm text-slate-500">Technical team manages repair reports.</p>
              )}
            </section>

            {/* Audit History */}
            <section className="card-pad lg:col-span-2">
              <h3 className="font-bold mb-3">Full audit & technical history</h3>
              {[
                ...(detail.auditTrail || []).map((x) => ({ ...x, _kind: 'audit' })),
                ...(detail.reports || []).map((x) => ({ ...x, _kind: 'report' })),
              ]
                .sort(
                  (a, b) =>
                    new Date(b.timestamp || b.createdAt) - new Date(a.timestamp || a.createdAt)
                )
                .map((x, i) => (
                  <div key={i} className="border-b py-3 text-sm">
                    <b>{x.action || `Technical report: ${statusLabel(x.status)}`}</b> ·{' '}
                    {x.performedBy?.name || x.technicianName || 'System'}
                    <p className="text-slate-500">
                      {x.notes || x.diagnosis || ''} ·{' '}
                      {new Date(x.timestamp || x.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
            </section>
          </div>
        )}
      </div>
    );
  }

  // ---------------- LIST VIEW ----------------
  return (
    <div className="fade-up space-y-5 px-3">
      <PageHeader
        title="Loan & Return Board"
        subtitle="Track loan returns, repair intake and technical progress"
        action={
          canManage && (
            <button className="btn btn-primary text-white gap-2" onClick={() => setShow(true)}>
              <Plus className="w-4 h-4" /> Record return
            </button>
          )
        }
      />

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          className="input input-bordered bg-white w-full pl-9"
          placeholder="Search item, serial number or school/company"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          className="select select-bordered bg-white"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="">All return types</option>
          <option value="loan">Loan returns</option>
          <option value="repair">Repair returns</option>
        </select>
        <select
          className="select select-bordered bg-white"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="waiting">Waiting</option>
          <option value="accepted">Accepted</option>
          <option value="under_repair">Under Repair</option>
          <option value="fully_repaired">Fully Repaired</option>
          <option value="sent_out">Sent Out</option>
        </select>
      </div>

      {/* Create Form */}
      {show && (
        <form onSubmit={create} className="card-pad grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <h3 className="font-bold sm:col-span-2 lg:col-span-3">New return record</h3>
          <input
            required
            className="input input-bordered"
            placeholder="Item name"
            value={form.itemName}
            onChange={(e) => setForm({ ...form, itemName: e.target.value })}
          />
          <input
            required
            className="input input-bordered"
            placeholder="Serial number"
            value={form.serialNumber}
            onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
          />
          <input
            required
            className="input input-bordered"
            placeholder="School / Company"
            value={form.organization}
            onChange={(e) => setForm({ ...form, organization: e.target.value })}
          />
          <input
            required
            type="date"
            className="input input-bordered"
            value={form.dateReturned}
            onChange={(e) => setForm({ ...form, dateReturned: e.target.value })}
          />
          <select
            className="select select-bordered"
            value={form.returnType}
            onChange={(e) => setForm({ ...form, returnType: e.target.value })}
          >
            <option value="loan">Return for Loan</option>
            <option value="repair">Return for Repair</option>
          </select>
          <select
            className="select select-bordered"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="board">Board</option>
            <option value="ops">OPS</option>
            <option value="other">Other</option>
          </select>

          {form.returnType === 'repair' && (
            <>
              <select
                className="select select-bordered"
                value={form.repairReason}
                onChange={(e) => setForm({ ...form, repairReason: e.target.value })}
              >
                <option value="screen_issues">Screen issues</option>
                <option value="power_issues">Power issues</option>
                <option value="backlight_issue">Backlight issue</option>
                <option value="damage">Damage</option>
                <option value="other">Other</option>
              </select>
              <textarea
                className="textarea textarea-bordered"
                placeholder="Condition / custom note"
                value={form.conditionNote}
                onChange={(e) => setForm({ ...form, conditionNote: e.target.value })}
              />
            </>
          )}

          <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
            <button className="btn btn-primary text-white">Save return</button>
            <button type="button" className="btn btn-ghost" onClick={() => setShow(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="card-base overflow-x-auto">
        <table className="table w-full">
          <thead>
            <tr>
              <th>Item / Serial</th>
              <th>School / Company</th>
              <th>Type</th>
              <th>Date returned</th>
              <th>Status</th>
              <th>Received by</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7">
                  <LoadingSpinner />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-10 text-slate-400">
                  <ClipboardList className="mx-auto mb-2" />
                  No returns recorded
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r._id}>
                  <td>
                    <b>{r.itemName}</b>
                    <div className="font-mono text-xs text-slate-500">{r.serialNumber}</div>
                  </td>
                  <td>{r.organization}</td>
                  <td className="capitalize">{r.returnType}</td>
                  <td>{new Date(r.dateReturned).toLocaleDateString()}</td>
                  <td>
                    <span className="badge badge-outline">{statusLabel(r.status)}</span>
                  </td>
                  <td>{r.receivedBy?.name || '—'}</td>
                  <td>
                    <button className="btn btn-sm btn-ghost" onClick={() => navigate(`/returns/${r._id}`)}>
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}