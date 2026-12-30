import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle, XCircle, Loader, PackageCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'

export default function ConfirmMissingItemsPage() {
  const { token } = useParams()
  const [state, setState] = useState('loading')
  const [request, setRequest] = useState(null)
  const [confirmedBy, setConfirmedBy] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api.get(`/deliveries/confirm-missing-items/${token}`)
      .then(({ data }) => {
        if (!active) return
        setRequest(data.request)
        setState('valid')
      })
      .catch(() => { if (active) setState('invalid') })
    return () => { active = false }
  }, [token])

  const submit = async e => {
    e.preventDefault()
    if (!confirmedBy.trim()) return toast.error('Please enter your full name')
    setSubmitting(true)
    try {
      const { data } = await api.post(`/deliveries/confirm-missing-items/${token}`, { confirmedBy: confirmedBy.trim() })
      setRequest(prev => ({ ...prev, ...data.request }))
      setState('success')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Confirmation failed')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-12">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-xl bg-slate-950 text-white flex items-center justify-center mx-auto mb-3"><PackageCheck /></div>
          <p className="font-bold text-xl text-slate-950">EDTEK StoreTrack</p>
          <h1 className="text-lg font-bold text-slate-800 mt-4">Outstanding Items Receipt</h1>
          <p className="text-sm text-slate-500 mt-1">Separate confirmation for the items previously reported missing</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-8">
          {state === 'loading' && <div className="py-10 text-center"><Loader className="animate-spin mx-auto text-blue-600" /><p className="text-sm text-slate-500 mt-3">Verifying secure link…</p></div>}
          {state === 'invalid' && <div className="py-8 text-center"><XCircle className="mx-auto text-red-500" size={42}/><h2 className="font-bold text-lg mt-3">Link invalid or expired</h2><p className="text-sm text-slate-500 mt-2">Please contact the store team to request a new confirmation email.</p></div>}
          {state === 'success' && <div className="py-8 text-center"><CheckCircle className="mx-auto text-emerald-600" size={48}/><h2 className="font-bold text-xl text-emerald-700 mt-3">Receipt confirmed</h2><p className="text-sm text-slate-600 mt-2">Thank you. The store team has been notified that the outstanding items were received.</p><p className="text-xs text-slate-400 mt-4">Request #{request?.requestNumber}</p></div>}
          {state === 'valid' && <form onSubmit={submit} className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><span className="text-slate-500">Request</span><strong>{request?.requestNumber}</strong></div>
              <div className="flex justify-between gap-3"><span className="text-slate-500">Organization</span><strong className="text-right">{request?.toOrganization}</strong></div>
              <div><p className="text-xs uppercase font-bold tracking-wide text-slate-400 mb-1">Previously reported missing items</p><p className="text-slate-700">{request?.missingItemsNote}</p></div>
              {request?.missingItemsDispatchedAt && <p className="text-xs text-emerald-700">Dispatch recorded: {new Date(request.missingItemsDispatchedAt).toLocaleString()}</p>}
            </div>
            <div><label className="text-sm font-semibold text-slate-700">Your full name</label><input className="input input-bordered w-full bg-white mt-1" value={confirmedBy} onChange={e => setConfirmedBy(e.target.value)} placeholder="Enter your full name" required /></div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">Only confirm if you have physically received all the outstanding items listed above. If any items are still missing, do not submit this confirmation.</div>
            <button disabled={submitting} className="btn btn-primary text-white w-full">{submitting ? 'Submitting…' : 'Confirm receipt of outstanding items'}</button>
          </form>}
        </div>
        <p className="text-center text-xs text-slate-400 mt-5">EDTEK Interactive · Automated receipt verification</p>
      </div>
    </div>
  )
}
