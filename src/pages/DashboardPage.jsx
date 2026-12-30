import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { fmtDateTime, categoryLabel } from '../utils/format'
import { StatusBadge, LoadingSpinner } from '../components/shared'
import {
  Package, ClipboardList, CheckCircle, Clock, AlertTriangle, XCircle,
  Cpu, Camera, Monitor, Wrench, TrendingUp, TrendingDown, Truck,
  Activity, Users, CalendarDays, ArrowUpRight, BarChart3, RefreshCw
} from 'lucide-react'

const COLORS = ['#2563eb', '#0d9488', '#8b5cf6', '#f59e0b', '#e11d48', '#64748b', '#16a34a']
const CATEGORY_ICONS = { teklite: Monitor, tekboost: Monitor, tekpremium: Monitor, ops: Cpu, camera: Camera, board_stand: Package, accessory: Package, other: Package }
const safeDate = value => { const d = value ? new Date(value) : null; return d && !Number.isNaN(d.getTime()) ? d : null }
const quantityOf = item => Number(item?.quantityApproved ?? item?.quantityRequested ?? item?.quantity ?? 0) || 0
const isIssueResolved = r => Boolean(r.missingItemsEmailConfirmedAt)

function StatCard({ icon: Icon, label, value, tone = 'blue', hint, to }) {
  const tones = {
    blue: ['#eff6ff', '#2563eb'], green: ['#ecfdf5', '#059669'], amber: ['#fffbeb', '#d97706'],
    red: ['#fef2f2', '#dc2626'], violet: ['#f5f3ff', '#7c3aed'], slate: ['#f1f5f9', '#475569']
  }
  const [bg, color] = tones[tone]
  const content = <div className="stat-card dashboard-stat">
    <div className="dashboard-stat-icon" style={{ background: bg, color }}><Icon size={20} /></div>
    <div className="min-w-0"><p className="dashboard-stat-value">{Number(value || 0).toLocaleString()}</p><p className="dashboard-stat-label">{label}</p>{hint && <p className="dashboard-stat-hint">{hint}</p>}</div>
    {to && <ArrowUpRight className="ml-auto text-slate-300" size={17} />}
  </div>
  return to ? <Link to={to} className="block hover:-translate-y-0.5 transition-transform">{content}</Link> : content
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`card-pad dashboard-panel ${className}`}>
    <div className="flex items-start justify-between gap-3 mb-5"><div><h3 className="dashboard-panel-title">{title}</h3>{subtitle && <p className="dashboard-panel-subtitle">{subtitle}</p>}</div>{action}</div>
    {children}
  </section>
}

function PieChart({ data }) {
  const total = data.reduce((n, d) => n + d.value, 0)
  if (!total) return <EmptyChart label="No order status data yet" />
  let cursor = 0
  const stops = data.map((d, i) => { const start = cursor; cursor += d.value / total * 100; return `${COLORS[i % COLORS.length]} ${start}% ${cursor}%` }).join(', ')
  return <div className="flex flex-col sm:flex-row items-center gap-6">
    <div className="dashboard-donut" style={{ background: `conic-gradient(${stops})` }}><div><strong>{total.toLocaleString()}</strong><span>Orders</span></div></div>
    <div className="flex-1 w-full space-y-2">{data.map((d, i) => <div key={d.label} className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-2 text-slate-600"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />{d.label}</span><strong className="text-slate-800 tabular-nums">{d.value} <span className="text-slate-400 font-normal">({Math.round(d.value / total * 100)}%)</span></strong></div>)}</div>
  </div>
}

function BarChart({ data, valueLabel = 'Orders' }) {
  const max = Math.max(1, ...data.map(d => d.value))
  if (!data.length || !data.some(d => d.value)) return <EmptyChart label="No activity recorded for this period" />
  return <div className="dashboard-bars" role="img" aria-label={`${valueLabel} bar chart`}>
    {data.map((d, i) => <div className="dashboard-bar-column" key={d.label} title={`${d.label}: ${d.value}`}>
      <span className="dashboard-bar-value">{d.value}</span><div className="dashboard-bar-track"><div className="dashboard-bar-fill" style={{ height: `${Math.max(3, d.value / max * 100)}%`, background: COLORS[i % COLORS.length] }} /></div><span className="dashboard-bar-label">{d.label}</span>
    </div>)}
  </div>
}

function MovementTrend({ data = [] }) {
  if (!data.length) return <EmptyChart label="No stock movement history recorded" />
  const max = Math.max(1, ...data.flatMap(d => [Number(d.incoming || 0), Number(d.outgoing || 0)]))
  return <div className="space-y-3">
    <div className="flex items-center gap-4 text-[11px] text-slate-500">
      <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full bg-emerald-500" /> Incoming</span>
      <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full bg-blue-500" /> Outgoing</span>
    </div>
    <div className="flex items-end gap-2 h-36 border-b border-slate-100 pb-1">
      {data.map(d => <div key={d.month || d.day} className="flex-1 h-full flex items-end justify-center gap-1 min-w-0" title={`${d.month || d.day}: ${d.incoming} in, ${d.outgoing} out`}>
        <div className="w-2/5 max-w-5 rounded-t bg-emerald-500" style={{ height: `${Math.max(d.incoming ? 3 : 0, d.incoming / max * 100)}%` }} />
        <div className="w-2/5 max-w-5 rounded-t bg-blue-500" style={{ height: `${Math.max(d.outgoing ? 3 : 0, d.outgoing / max * 100)}%` }} />
      </div>)}
    </div>
    <div className="flex justify-between text-[9px] text-slate-400">
      {data.filter((_, i) => i === 0 || i === data.length - 1 || (data.length <= 7 ? true : i % 5 === 0)).map(d => <span key={d.month || d.day}>{d.month ? new Date(`${d.month}-01T00:00:00`).toLocaleDateString('en', { month: 'short' }) : new Date(`${d.day}T00:00:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' })}</span>)}
    </div>
  </div>
}

function Histogram({ data }) {
  const buckets = [
    { label: '1–5', min: 1, max: 5 }, { label: '6–10', min: 6, max: 10 },
    { label: '11–20', min: 11, max: 20 }, { label: '21–50', min: 21, max: 50 },
    { label: '51+', min: 51, max: Infinity }
  ].map(bucket => ({ ...bucket, value: data.filter(r => {
    const qty = (r.items || []).reduce((sum, item) => sum + quantityOf(item), 0)
    return qty >= bucket.min && qty <= bucket.max
  }).length }))
  return <><BarChart data={buckets} valueLabel="Orders" /><p className="text-[11px] text-slate-400 mt-2">Distribution by total item quantity per order.</p></>
}

function LineChart({ data }) {
  if (!data.length || !data.some(d => d.value)) return <EmptyChart label="No daily order activity recorded" />
  const width = 640, height = 210, pad = 24
  const max = Math.max(1, ...data.map(d => d.value))
  const points = data.map((d, i) => `${pad + i * (width - pad * 2) / Math.max(1, data.length - 1)},${height - pad - d.value / max * (height - pad * 2)}`).join(' ')
  const first = points.split(' ')[0].split(','); const last = points.split(' ').at(-1).split(',')
  return <div className="w-full overflow-hidden"><svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Daily order trend line chart">
    {[0, .5, 1].map(t => <line key={t} x1={pad} x2={width - pad} y1={pad + t * (height - pad * 2)} y2={pad + t * (height - pad * 2)} stroke="#e2e8f0" strokeDasharray="4 5" />)}
    <polygon points={`${first.join(',')} ${points} ${last[0]},${height - pad}`} fill="#2563eb" opacity=".08" />
    <polyline points={points} fill="none" stroke="#2563eb" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    {data.map((d, i) => { const x = pad + i * (width - pad * 2) / Math.max(1, data.length - 1); const y = height - pad - d.value / max * (height - pad * 2); return <circle key={d.label} cx={x} cy={y} r="4" fill="#fff" stroke="#2563eb" strokeWidth="2.5"><title>{d.label}: {d.value} orders</title></circle> })}
  </svg><div className="flex justify-between text-[10px] text-slate-400 px-1">{data.filter((_, i) => i === 0 || i === data.length - 1 || i === Math.floor(data.length / 2)).map(d => <span key={d.label}>{d.label}</span>)}</div></div>
}

function EmptyChart({ label }) { return <div className="h-44 flex flex-col items-center justify-center text-center text-slate-400"><BarChart3 size={27} className="mb-2 opacity-40" /><p className="text-xs">{label}</p></div> }

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [period, setPeriod] = useState('12m')
  const isAdmin = user?.role === 'admin'

  const fetchDashboard = async () => {
    setLoading(true)
    try {
      const response = await api.get('/dashboard')
      setData(response.data || {})
    } catch (error) {
      console.error('Dashboard load failed:', error)
      setData({})
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchDashboard() }, [])
  useEffect(() => {
    if (!isAdmin) return
    let active = true
    const loadHistory = async () => {
      setHistoryLoading(true)
      try {
        const response = await api.get('/requests', { params: { page: 1, limit: 1000, sortBy: 'createdAt', sortOrder: 'desc' } })
        if (active) setHistory(response.data?.requests || [])
      } catch (error) {
        console.warn('Full analytics history unavailable; showing dashboard recent activity.', error)
        if (active) setHistory([])
      } finally { if (active) setHistoryLoading(false) }
    }
    loadHistory()
    return () => { active = false }
  }, [isAdmin])

  const stats = data?.stats || {}
  const requests = stats.requests || {}
  const stock = stats.stock || {}
  const recentRequests = data?.recentRequests || []
  const recentStock = data?.recentStock || []
  const allRequests = history.length ? history : recentRequests
  const issueRequests = allRequests.filter(r => r.missingItemsNote)
  const unresolvedIssues = issueRequests.filter(r => !isIssueResolved(r))
  const resolvedIssues = issueRequests.filter(isIssueResolved)
  const unresolvedIssueCount = Number(data?.missingIssues?.unresolved ?? unresolvedIssues.length)
  const resolvedIssueCount = Number(data?.missingIssues?.resolved ?? resolvedIssues.length)
  const completeOrders = allRequests.filter(r => r.status === 'completed').length

  const analytics = useMemo(() => {
    const now = new Date()
    const source = allRequests.filter(r => safeDate(r.createdAt))
    const start = new Date(now)
    if (period === '7d') start.setDate(start.getDate() - 6)
    else if (period === '30d') start.setDate(start.getDate() - 29)
    else start.setMonth(start.getMonth() - 11, 1)
    const filtered = source.filter(r => safeDate(r.createdAt) >= start)
    const bins = period === '12m'
      ? Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en', { month: 'short' }), value: 0, incoming: 0, outgoing: 0 } })
      : Array.from({ length: period === '7d' ? 7 : 30 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return { key: d.toDateString(), label: period === '7d' ? d.toLocaleDateString('en', { weekday: 'short' }) : `${d.getDate()}`, value: 0, incoming: 0, outgoing: 0 } })
    filtered.forEach(r => {
      const d = safeDate(r.createdAt)
      const key = period === '12m' ? `${d.getFullYear()}-${d.getMonth()}` : d.toDateString()
      const bin = bins.find(b => b.key === key)
      if (bin) { bin.value++; bin.outgoing += (r.items || []).reduce((sum, item) => sum + quantityOf(item), 0) }
    })
    const statusData = ['pending', 'approved', 'processing', 'shipped', 'confirmed', 'completed', 'rejected'].map(label => ({ label: label[0].toUpperCase() + label.slice(1), value: allRequests.filter(r => r.status === label).length })).filter(x => x.value)
    // Attribute each order to the actual creator, regardless of role.
    // Older records can recover the creator from the initial workflow log.
    const creators = new Map()
    allRequests
      // Performance includes submitted, approved and completed orders only.
      // Drafts, rejected requests and operational intermediate statuses are excluded.
      .filter(r => ['pending', 'approved', 'completed'].includes(String(r.status || '').toLowerCase()))
      .forEach(r => {
      // Only the explicit creation event may identify the original creator.
      // Never attribute a request to a later approver, storekeeper, dispatcher,
      // or other staff member just because they appear first in workflow history.
      const creationLog = (r.workflowLog || []).find(log =>
        ['Request Submitted', 'Draft Saved'].includes(String(log.stage || '').trim())
      )
      const creator = r.requestedBy && typeof r.requestedBy === 'object'
        ? r.requestedBy
        : (creationLog?.performedBy && typeof creationLog.performedBy === 'object'
          ? creationLog.performedBy
          : null)
      const creatorName = creator?.name?.trim()
      const creatorId = creator?._id || creator?.id || null
      const displayName = creatorName || (creatorId ? 'Creator name unavailable' : 'Unassigned')
      const key = creatorId ? String(creatorId) : `name:${displayName}`
      const current = creators.get(key) || {
        name: displayName,
        role: creator?.role || 'unknown',
        orders: 0,
        completed: 0,
        volume: 0
      }
      current.orders++
      if (r.status === 'completed') current.completed++
      current.volume += (r.items || []).reduce((sum, item) => sum + quantityOf(item), 0)
      creators.set(key, current)
    })
    const performers = [...creators.values()]
      .sort((a, b) => b.completed - a.completed || b.orders - a.orders || a.name.localeCompare(b.name))
      .slice(0, 12)
    const stockIn = Number(data?.stockMovements?.incoming ?? recentStock.reduce((sum, item) => sum + Number(item.quantityAdded ?? item.quantityReceived ?? item.quantity ?? 0), 0))
    const stockOut = Number(data?.stockMovements?.outgoing ?? 0)
    return { bins, statusData, performers, marketerCount: creators.size, filtered, filteredCount: filtered.length, stockIn, stockOut }
  }, [allRequests, period, recentStock, data?.stockMovements])

  if (loading) return <LoadingSpinner />

  const s = stats || {}
  const periodLabel = period === '12m' ? 'Last 12 months' : period === '30d' ? 'Last 30 days' : 'Last 7 days'

  return <div className="fade-up dashboard-page">
    <div className="dashboard-heading">
      <div><div className="flex items-center gap-2 mb-1"><span className="dashboard-live-dot" /><span className="text-[11px] font-bold uppercase tracking-[.16em] text-blue-600">Operations overview</span></div><h1 className="page-title">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user?.name?.split(' ')[0] || 'there'}</h1><p className="page-subtitle">Here’s what’s happening across your inventory and orders.</p></div>
      <div className="flex items-center gap-2"><span className="dashboard-role-pill">{user?.role}</span><button onClick={fetchDashboard} className="btn btn-outline btn-sm gap-2 bg-white" title="Refresh dashboard"><RefreshCw size={14} /> <span className="hidden sm:inline">Refresh</span></button></div>
    </div>

    <div className="flex items-center justify-between mb-3"><p className="section-label mb-0">Inventory health</p><Link to="/stock" className="text-xs font-semibold text-blue-600 hover:text-blue-800">Manage inventory <ArrowUpRight size={13} className="inline" /></Link></div>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-7">
      <StatCard icon={Package} label="Total stock items" value={stock.total} tone="blue" to="/stock" />
      <StatCard icon={CheckCircle} label="Available in stock" value={stock.inStock} tone="green" to="/stock" />
      <StatCard icon={AlertTriangle} label="Low stock" value={stock.lowStock} tone="amber" to="/stock" />
      <StatCard icon={XCircle} label="Out of stock" value={stock.outOfStock} tone="red" to="/stock" />
    </div>

    <div className="flex items-center justify-between mb-3"><p className="section-label mb-0">Order pipeline</p><Link to="/requests" className="text-xs font-semibold text-blue-600 hover:text-blue-800">View all orders <ArrowUpRight size={13} className="inline" /></Link></div>
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-7">
      <StatCard icon={Clock} label="Pending" value={requests.pending} tone="amber" to="/requests" />
      <StatCard icon={ClipboardList} label="Approved" value={requests.approved} tone="blue" to="/requests" />
      <StatCard icon={Activity} label="Processing" value={requests.processing} tone="violet" to="/requests" />
      <StatCard icon={Truck} label="Shipped" value={requests.shipped} tone="blue" to="/deliveries" />
      <StatCard icon={CheckCircle} label="Confirmed" value={requests.confirmed} tone="green" to="/deliveries" />
      <StatCard icon={Package} label="Completed" value={requests.completed ?? completeOrders} tone="slate" to="/requests" />
    </div>

    {isAdmin && <>
      <div className="dashboard-section-heading"><div><p className="section-label mb-1">Management intelligence</p><h2 className="text-lg font-bold text-slate-900">Performance & analytics</h2></div><div className="dashboard-period-switch">{[['7d', '7 days'], ['30d', '30 days'], ['12m', '12 months']].map(([value, label]) => <button key={value} onClick={() => setPeriod(value)} className={period === value ? 'active' : ''}>{label}</button>)}</div></div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel title="Order status distribution" subtitle="Current order pipeline"><PieChart data={analytics.statusData} /></Panel>
        <Panel title="Order activity" subtitle={`${periodLabel} · ${analytics.filteredCount} recorded orders`} className="xl:col-span-2"><LineChart data={analytics.bins} /></Panel>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-4">
        <Panel title="Daily / monthly order volume" subtitle={`Orders created · ${periodLabel}`}><BarChart data={analytics.bins} /></Panel>
        <Panel title="Order quantity histogram" subtitle="How large are submitted orders?"><Histogram data={analytics.filtered} /></Panel>
        <Panel title="Stock movement snapshot" subtitle="Units represented by the available dashboard records">
          <div className="grid grid-cols-2 gap-3 mb-5"><div className="rounded-xl bg-emerald-50 p-4"><div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold"><TrendingUp size={16} /> Stock received</div><p className="text-2xl font-bold text-emerald-800 mt-2">{analytics.stockIn.toLocaleString()}</p><p className="text-[11px] text-emerald-700/70 mt-1">From recent stock entries</p></div><div className="rounded-xl bg-blue-50 p-4"><div className="flex items-center gap-2 text-blue-700 text-xs font-semibold"><TrendingDown size={16} /> Order item volume</div><p className="text-2xl font-bold text-blue-800 mt-2">{analytics.stockOut.toLocaleString()}</p><p className="text-[11px] text-blue-700/70 mt-1">Recorded stock dispatch ledger</p></div></div>
          <MovementTrend data={period === '12m' ? (data?.stockMovements?.monthly || []) : (data?.stockMovements?.daily || []).slice(period === '7d' ? -7 : -30)} />
          <p className="text-[11px] text-slate-400 mt-3">Incoming and outgoing totals are calculated from the stock movement history recorded by the backend.</p>
        </Panel>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <Panel title="Issue resolution" subtitle="Customer-reported missing items">
          <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs font-semibold text-rose-700">Unresolved</p><p className="text-3xl font-bold text-rose-800 mt-1">{unresolvedIssueCount}</p></div><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-700">Resolved</p><p className="text-3xl font-bold text-emerald-800 mt-1">{resolvedIssueCount}</p></div></div>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Issue totals use the resolution fields currently present in returned request records. We’ll align these to the backend’s final issue workflow.</div>
          <Link to="/requests" className="inline-flex mt-4 text-xs font-bold text-blue-600">Review customer reports <ArrowUpRight size={13} className="ml-1" /></Link>
        </Panel>
        <Panel title="Order creator performance" subtitle="Orders are attributed to the person who originally created them" className="xl:col-span-2">
          {analytics.performers.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100"><th className="pb-3 font-bold">Order creator</th><th className="pb-3 font-bold text-right">Orders</th><th className="pb-3 font-bold text-right">Completed</th><th className="pb-3 font-bold text-right">Units</th><th className="pb-3 font-bold text-right">Completion</th><th className="pb-3 font-bold">Performance</th></tr></thead><tbody>{analytics.performers.map((p, i) => <tr key={p.name} className="border-b border-slate-50 last:border-0"><td className="py-3"><div className="flex items-center gap-2"><span className="w-7 h-7 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center text-[10px] font-bold">{p.name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</span><span className="font-semibold text-slate-700">{p.name}</span></div></td><td className="py-3 text-right font-semibold">{p.orders}</td><td className="py-3 text-right font-semibold text-emerald-700">{p.completed}</td><td className="py-3 text-right text-slate-600">{p.volume.toLocaleString()}</td><td className="py-3 text-right text-slate-500">{p.orders ? Math.round(p.completed / p.orders * 100) : 0}%</td><td className="py-3 min-w-24"><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-blue-500" style={{ width: `${p.orders ? p.completed / p.orders * 100 : 0}%` }} /></div></td></tr>)}</tbody></table></div> : <EmptyChart label="No salesperson activity available" />}
          {historyLoading && <p className="text-[11px] text-slate-400 mt-2">Refreshing performance data…</p>}
        </Panel>
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-7">
        <StatCard icon={AlertTriangle} label="Unresolved issues" value={unresolvedIssueCount} tone="red" to="/requests" />
        <StatCard icon={CheckCircle} label="Resolved issues" value={resolvedIssueCount} tone="green" to="/requests" />
        <StatCard icon={Package} label="Completed orders" value={completeOrders} tone="slate" to="/requests" />
        <StatCard icon={Users} label="Active sales profiles" value={analytics.marketerCount} tone="violet" to="/users" />
      </div>
    </>}

    {['admin', 'storekeeper', 'sales', 'technical'].includes(user?.role) && <div className="mb-7"><div className="flex items-center justify-between mb-3"><p className="section-label mb-0">Repairs & returns</p><Link to="/returns" className="text-xs font-semibold text-blue-600">Open return board <ArrowUpRight size={13} className="inline" /></Link></div><div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><StatCard icon={Wrench} label="Total returns for repair" value={s.repairs?.total} tone="violet" /><StatCard icon={CheckCircle} label="Repaired & sent out" value={s.repairs?.sentOut} tone="green" /><StatCard icon={Clock} label="Currently under repair" value={s.repairs?.underRepair} tone="amber" /></div></div>}

    {data?.categoryBreakdown?.length > 0 && <Panel title="Inventory by category" subtitle="Current stock distribution" className="mb-4"><div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">{data.categoryBreakdown.map(c => { const Icon = CATEGORY_ICONS[c._id] || Package; return <div key={c._id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"><div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><Icon size={17} /></div><div><p className="text-sm font-bold text-slate-800">{Number(c.totalQty || 0).toLocaleString()}</p><p className="text-xs text-slate-500 capitalize">{categoryLabel(c._id)}</p></div></div> })}</div></Panel>}

    <div className="grid lg:grid-cols-2 gap-4 pb-8">
      <Panel title="Recent requests" subtitle="Latest order activity" action={<Link to="/requests" className="text-xs font-bold text-blue-600">View all</Link>}>
        {recentRequests.length ? <div className="divide-y divide-slate-100">{recentRequests.slice(0, 6).map(r => <Link key={r._id} to={`/requests/${r._id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 rounded-lg px-2"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800 truncate">{r.requestNumber}</p><p className="text-xs text-slate-400 truncate">{r.toOrganization} · {fmtDateTime(r.createdAt)}</p></div><StatusBadge status={r.status} /></Link>)}</div> : <EmptyChart label="No requests yet" />}
      </Panel>
      <Panel title="Recent stock entries" subtitle="Latest inventory updates" action={<Link to="/stock" className="text-xs font-bold text-blue-600">View inventory</Link>}>
        {recentStock.length ? <div className="divide-y divide-slate-100">{recentStock.slice(0, 6).map(item => <Link key={item._id} to={`/stock/${item._id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 rounded-lg px-2"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800 truncate">{item.name}{item.screenSize ? ` ${item.screenSize}"` : ''}</p><p className="text-xs text-slate-400 font-mono truncate">{item.serialNumber} · Remaining: {item.quantityRemaining}</p></div><StatusBadge status={item.status} /></Link>)}</div> : <EmptyChart label="No stock entries yet" />}
      </Panel>
    </div>
  </div>
}
