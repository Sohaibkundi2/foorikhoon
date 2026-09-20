'use client'

import { useEffect, useState, useMemo } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useRouter } from 'next/navigation'
import api from '@/lib/api'
import Link from 'next/link'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Plus,
  TriangleAlert,
  Building2,
  Droplet,
  Activity,
  ShieldCheck,
  Layers,
  ChevronRight,
  UserPlus,
  Users,
  CheckCircle2,
  X,
  Pencil,
  Trash2,
  Key
} from 'lucide-react'
import {
  Chip,
  LiveDot,
  Texture,
  urgencyTone,
  statusTone
} from '@/components/fk'

dayjs.extend(relativeTime)

interface HospitalProfile {
  id: string
  name: string
  address: string
  licenseNo: string
  verified: boolean
  user: {
    name: string
    email: string
    city: string
    phone: string | null
  }
}

interface BloodRequest {
  id: string
  bloodGroup: string
  units: number
  urgency: string
  status: string
  notes: string | null
  createdAt: string
  matches: { id: string }[]
}

interface Inventory {
  id: string
  bloodGroup: string
  units: number
}

interface HospitalStaff {
  id: string
  userId: string
  name: string
  email: string
  phone: string | null
  city: string
  role: string
  isActive?: boolean
  totalDonorsRegistered: number
  createdAt: string
}

const bloodGroupLabels: Record<string, string> = {
  A_POS: 'A+', A_NEG: 'A−', B_POS: 'B+', B_NEG: 'B−',
  AB_POS: 'AB+', AB_NEG: 'AB−', O_POS: 'O+', O_NEG: 'O−'
}

const LOW_STOCK_UNITS = 5

export default function HospitalDashboard() {
  const { user } = useAuthStore()
  const router = useRouter()

  const [hospital, setHospital] = useState<HospitalProfile | null>(null)
  const [requests, setRequests] = useState<BloodRequest[]>([])
  const [inventory, setInventory] = useState<Inventory[]>([])
  const [staffList, setStaffList] = useState<HospitalStaff[]>([])
  const [loading, setLoading] = useState(true)
  const [hydrated, setHydrated] = useState(false)

  // Staff creation modal state
  const [staffModalOpen, setStaffModalOpen] = useState(false)
  const [staffName, setStaffName] = useState('')
  const [staffEmail, setStaffEmail] = useState('')
  const [staffPhone, setStaffPhone] = useState('')
  const [staffPassword, setStaffPassword] = useState('')
  const [staffSubmitting, setStaffSubmitting] = useState(false)
  const [staffError, setStaffError] = useState('')
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null)
  const [createdStaffCreds, setCreatedStaffCreds] = useState<{ email: string; pass: string } | null>(null)

  // Staff edit modal state
  const [editingStaff, setEditingStaff] = useState<HospitalStaff | null>(null)
  const [editStaffName, setEditStaffName] = useState('')
  const [editStaffEmail, setEditStaffEmail] = useState('')
  const [editStaffPhone, setEditStaffPhone] = useState('')
  const [editStaffPassword, setEditStaffPassword] = useState('')
  const [editStaffSubmitting, setEditStaffSubmitting] = useState(false)
  const [editStaffError, setEditStaffError] = useState('')

  // Staff delete modal state
  const [staffToDelete, setStaffToDelete] = useState<HospitalStaff | null>(null)
  const [deletingStaff, setDeletingStaff] = useState(false)
  const [deleteStaffError, setDeleteStaffError] = useState('')

  const openEditStaff = (s: HospitalStaff) => {
    setEditingStaff(s)
    setEditStaffName(s.name)
    setEditStaffEmail(s.email)
    setEditStaffPhone(s.phone || '')
    setEditStaffPassword('')
    setEditStaffError('')
  }

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingStaff) return
    setEditStaffError('')
    try {
      setEditStaffSubmitting(true)
      await api.put(`/api/hospital/staff/${editingStaff.id}`, {
        name: editStaffName.trim(),
        email: editStaffEmail.trim(),
        phone: editStaffPhone.trim() || undefined,
        password: editStaffPassword.trim() || undefined,
      })
      const staffRes = await api.get('/api/hospital/staff')
      setStaffList(staffRes.data.staff || [])
      setEditingStaff(null)
    } catch (err: any) {
      console.error('Failed to update staff:', err)
      setEditStaffError(err?.response?.data?.message || 'Failed to update staff member.')
    } finally {
      setEditStaffSubmitting(false)
    }
  }

  const openDeleteStaff = (s: HospitalStaff) => {
    setStaffToDelete(s)
    setDeleteStaffError('')
  }

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return
    setDeleteStaffError('')
    try {
      setDeletingStaff(true)
      await api.delete(`/api/hospital/staff/${staffToDelete.id}`)
      const staffRes = await api.get('/api/hospital/staff')
      setStaffList(staffRes.data.staff || [])
      setStaffToDelete(null)
    } catch (err: any) {
      console.error('Failed to delete staff:', err)
      setDeleteStaffError(err?.response?.data?.message || 'Failed to deactivate staff member.')
    } finally {
      setDeletingStaff(false)
    }
  }

  useEffect(() => {
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!user) { router.push('/login'); return }
    if (user.role === 'ADMIN') { router.push('/admin/dashboard'); return }
    if (user.role === 'DONOR') { router.push('/donor/dashboard'); return }
    if (user.role !== 'HOSPITAL') { router.push('/'); return }
    fetchData()
  }, [hydrated, user])

  const fetchData = async () => {
    try {
      const [profileRes, requestsRes, inventoryRes] = await Promise.all([
        api.get('/api/hospital/profile'),
        api.get('/api/hospital/requests'),
        api.get('/api/hospital/inventory'),
      ])
      setHospital(profileRes.data.hospitalProfile)
      setRequests(requestsRes.data.requests || [])
      setInventory(inventoryRes.data.inventory || [])

      if (profileRes.data.hospitalProfile?.verified) {
        try {
          const staffRes = await api.get('/api/hospital/staff')
          setStaffList(staffRes.data.staff || [])
        } catch (sErr) {
          console.warn('Failed to load hospital staff:', sErr)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    setStaffError('')
    setStaffSuccess(null)
    setCreatedStaffCreds(null)

    if (!staffName.trim() || !staffEmail.trim()) {
      setStaffError('Staff member name and email are required.')
      return
    }

    try {
      setStaffSubmitting(true)
      const res = await api.post('/api/hospital/staff', {
        name: staffName.trim(),
        email: staffEmail.trim(),
        phone: staffPhone.trim() || undefined,
        password: staffPassword.trim() || undefined,
      })

      setStaffSuccess('Staff account provisioned successfully!')
      setCreatedStaffCreds({
        email: res.data.staff.email,
        pass: res.data.staff.tempPassword,
      })

      // Refresh list
      const staffRes = await api.get('/api/hospital/staff')
      setStaffList(staffRes.data.staff || [])

      setStaffName('')
      setStaffEmail('')
      setStaffPhone('')
      setStaffPassword('')
    } catch (err: any) {
      console.error('Failed to create staff account:', err)
      setStaffError(err?.response?.data?.message || 'Failed to create staff account.')
    } finally {
      setStaffSubmitting(false)
    }
  }

  const activeRequests = useMemo(() => {
    return requests.filter(r => r.status === 'PENDING' || r.status === 'MATCHED')
  }, [requests])

  const pastRequests = useMemo(() => {
    return requests.filter(r => r.status === 'FULFILLED' || r.status === 'EXPIRED')
  }, [requests])

  const fulfilledCount = requests.filter(r => r.status === 'FULFILLED').length
  const unitsOnShelf = inventory.reduce((sum, i) => sum + i.units, 0)
  const lowStock = inventory.filter(i => i.units < LOW_STOCK_UNITS)
  const peakStock = Math.max(...inventory.map(i => i.units), 1)

  if (loading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-2 w-48 animate-pulse rounded-full bg-raised" />
          <p className="font-mono text-xs uppercase tracking-widest text-faint">
            Loading hospital dashboard...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink py-8 sm:py-12">
      <Texture ember={true} grid={true} noise={true} />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Masthead & Telemetry */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8 mb-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-full border border-blood/30 bg-blood/10 px-3.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blood w-fit">
              <LiveDot />
              <span>Hospital Portal</span>
            </div>

            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-bone sm:text-4xl md:text-5xl">
                {hospital?.name}
              </h1>
              <p className="mt-1.5 text-sm text-mute">
                {hospital?.user.city} • {hospital?.address}
                {hospital?.licenseNo && (
                  <span className="font-mono text-xs text-faint"> (Lic #{hospital.licenseNo})</span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {hospital?.verified ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-bone">
                  <BadgeCheck className="h-4 w-4 text-blood" />
                  <span>Verified Hospital</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  <Clock className="h-4 w-4" />
                  <span>Verification in Progress</span>
                </span>
              )}

              {lowStock.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-blood/30 bg-blood/15 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blood">
                  <TriangleAlert className="h-4 w-4" />
                  <span>{lowStock.length} Blood Group{lowStock.length > 1 ? 's' : ''} Low in Stock</span>
                </span>
              )}
            </div>

            {!hospital?.verified && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  <strong className="text-bone">Verification in Progress:</strong> Emergency requests will be activated once an administrator approves your hospital license.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Link
                href="/hospital/request/new"
                className="flex items-center gap-2 rounded-xl bg-blood px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_-3px_rgba(220,38,38,0.5)] transition-all hover:bg-blood-dark active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>Request Blood Now</span>
              </Link>
              <Link
                href="/hospital/requests"
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-mute hover:text-bone hover:border-line-soft transition-colors"
              >
                All Requests ({requests.length})
              </Link>
              <Link
                href="/hospital/inventory"
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-mute hover:text-bone hover:border-line-soft transition-colors"
              >
                Blood Stock
              </Link>
              <Link
                href="/hospital/analytics"
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-mute hover:text-bone hover:border-line-soft transition-colors"
              >
                Shortage Forecast
              </Link>
            </div>
          </div>

          {/* Standing Count Card */}
          <div className="rounded-3xl border border-line bg-surface/90 p-5 backdrop-blur-xl shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-faint">
                Blood Operations
              </span>
              <span className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-blood font-semibold">
                Live
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl border border-line bg-raised/40 p-3">
                <p className="font-mono text-[9px] uppercase tracking-wider text-faint">Total Requests</p>
                <p className="mt-1 font-mono text-xl font-bold text-bone">{requests.length}</p>
              </div>

              <div className="rounded-2xl border border-blood/30 bg-blood/10 p-3">
                <p className="font-mono text-[9px] uppercase tracking-wider text-blood">Active Now</p>
                <p className="mt-1 font-mono text-xl font-bold text-blood">{activeRequests.length}</p>
              </div>

              <div className="rounded-2xl border border-line bg-raised/40 p-3">
                <p className="font-mono text-[9px] uppercase tracking-wider text-faint">Completed</p>
                <p className="mt-1 font-mono text-xl font-bold text-bone">{fulfilledCount}</p>
              </div>

              <div className="rounded-2xl border border-line bg-raised/40 p-3">
                <p className="font-mono text-[9px] uppercase tracking-wider text-faint">Blood Bags in Stock</p>
                <p className="mt-1 font-mono text-xl font-bold text-bone">{unitsOnShelf}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Blood Inventory Health */}
        <div className="mb-10 rounded-3xl border border-line bg-surface/80 p-5 sm:p-7 backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-blood">01</span>
              <h2 className="text-lg font-bold tracking-tight text-bone">
                Blood Stock Monitor
              </h2>
            </div>

            <Link
              href="/hospital/inventory"
              className="flex items-center gap-1 font-mono text-xs text-mute hover:text-blood transition-colors"
            >
              <span>Update Stock</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {inventory.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-xs text-mute">No blood stock recorded for your hospital yet.</p>
              <Link
                href="/hospital/inventory"
                className="mt-2 inline-block text-xs font-semibold text-blood hover:underline"
              >
                Add Blood Bags
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {inventory.map((item) => {
                const isLow = item.units < LOW_STOCK_UNITS
                const pct = Math.min(Math.round((item.units / peakStock) * 100), 100)

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 transition-all ${
                      isLow
                        ? 'border-blood/40 bg-blood/10 shadow-[0_0_15px_-4px_rgba(220,38,38,0.2)]'
                        : 'border-line bg-raised/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xl font-extrabold text-blood">
                        {bloodGroupLabels[item.bloodGroup] || item.bloodGroup}
                      </span>
                      {isLow && (
                        <span className="font-mono text-[9px] uppercase font-bold text-blood">
                          Low Stock
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-bold text-bone">{item.units}</span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-faint">Bags</span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-surface overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isLow ? 'bg-blood' : 'bg-bone/60'
                        }`}
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Section 2: Active Requisitions Queue */}
        <div className="mb-10">
          <div className="flex items-center justify-between border-b border-line pb-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-blood">02</span>
              <h2 className="text-lg font-bold tracking-tight text-bone">
                Active Blood Requests
              </h2>
            </div>

            <Link
              href="/hospital/requests"
              className="flex items-center gap-1 font-mono text-xs text-mute hover:text-blood transition-colors"
            >
              <span>View All Requests</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activeRequests.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface/60 p-8 text-center backdrop-blur-md">
              <p className="text-sm font-semibold text-bone">No active blood requests</p>
              <p className="mt-1 text-xs text-mute">All patient requests have been fulfilled.</p>
              <Link
                href="/hospital/request/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blood py-2 px-4 text-xs font-semibold text-white shadow hover:bg-blood-dark transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Post New Request</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {activeRequests.map((req) => {
                const isCritical = req.urgency === 'CRITICAL'
                const matched = req.matches?.length ?? 0

                return (
                  <div
                    key={req.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                      isCritical
                        ? 'border-blood/40 bg-surface/90 shadow-[0_0_20px_-8px_rgba(220,38,38,0.25)]'
                        : 'border-line bg-surface/70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-blood/30 bg-blood/10">
                          <span className="font-mono text-lg font-bold text-blood">
                            {bloodGroupLabels[req.bloodGroup] || req.bloodGroup}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-bone">
                              {req.units} Bag{req.units > 1 ? 's' : ''} Needed
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                                isCritical
                                  ? 'border border-blood bg-blood/20 text-blood'
                                  : 'border border-line bg-raised text-mute'
                              }`}
                            >
                              {req.urgency}
                            </span>
                            <span className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-bone font-medium">
                              {req.status}
                            </span>
                          </div>

                          {req.notes && (
                            <p className="mt-1 text-xs text-mute italic">"{req.notes}"</p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-faint">
                            <span className={matched > 0 ? 'text-blood font-bold' : 'text-faint'}>
                              {matched} Donor{matched !== 1 ? 's' : ''} Notified
                            </span>
                            <span>•</span>
                            <span>{dayjs(req.createdAt).fromNow()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href="/hospital/requests"
                          className="rounded-xl border border-line bg-raised px-3.5 py-2 text-xs font-semibold text-bone hover:border-blood transition-colors"
                        >
                          View Donors
                        </Link>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Section 3: Blood Bank & Clinic Staff (Verified Hospitals Only) */}
        {hospital?.verified && (
          <div className="mb-10 rounded-3xl border border-line bg-surface/80 p-5 sm:p-7 backdrop-blur-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4 mb-5 gap-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-blood">03</span>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-bone">
                    Blood Bank & Clinic Staff ({staffList.length})
                  </h2>
                  <p className="text-xs text-mute">
                    Operators authorized to register walk-in donors on behalf of your facility.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStaffModalOpen(true)
                  setStaffError('')
                  setStaffSuccess(null)
                  setCreatedStaffCreds(null)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blood py-2 px-3.5 text-xs font-semibold text-white shadow hover:bg-blood-dark transition-colors self-start sm:self-auto cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Staff Member</span>
              </button>
            </div>

            {staffList.length === 0 ? (
              <div className="text-center py-8">
                <Users className="mx-auto h-7 w-7 text-faint" />
                <p className="mt-2 text-sm font-semibold text-bone">No staff members created yet</p>
                <p className="mt-1 text-xs text-mute">
                  Add reception or blood bank operators to register walk-in donors directly into ForiKhoon.
                </p>
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(true)}
                  className="mt-3 text-xs font-semibold text-blood hover:underline cursor-pointer"
                >
                  + Add First Staff Member
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {staffList.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-line bg-raised/40 p-4 transition-colors hover:border-line-soft space-y-2.5"
                  >
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-bone truncate">{s.name}</p>
                          {s.isActive === false ? (
                            <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[8px] uppercase font-bold text-rose-300">
                              Deactivated
                            </span>
                          ) : (
                            <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[8px] uppercase font-bold text-emerald-300">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-faint truncate">{s.email}</p>
                      </div>
                      <span className="inline-flex items-center rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-blood font-semibold">
                        STAFF
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-line-soft/60 pt-2 font-mono text-[11px] text-mute">
                      <span>Donors Added:</span>
                      <strong className="text-bone">{s.totalDonorsRegistered}</strong>
                    </div>

                    <div className="flex items-center justify-between font-mono text-[10px] text-faint">
                      <span>Phone: {s.phone || 'N/A'}</span>
                      <span>{dayjs(s.createdAt).fromNow()}</span>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-line-soft/40 pt-2">
                      <button
                        type="button"
                        onClick={() => openEditStaff(s)}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-mute hover:text-bone px-2.5 py-1 rounded bg-raised border border-line transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      {s.isActive !== false && (
                        <button
                          type="button"
                          onClick={() => openDeleteStaff(s)}
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-blood hover:text-white hover:bg-blood/20 px-2.5 py-1 rounded border border-blood/30 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Staff Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-blood" />
                <h4 className="text-base font-bold text-bone">Add Blood Bank Staff</h4>
              </div>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="rounded-lg p-1 text-faint hover:text-bone transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {staffError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-blood/40 bg-blood/10 p-3 text-xs text-bone">
                <TriangleAlert className="h-4 w-4 shrink-0 text-blood mt-0.5" />
                <span>{staffError}</span>
              </div>
            )}

            {staffSuccess && createdStaffCreds ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{staffSuccess}</span>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/40 p-3 font-mono text-xs text-bone space-y-1">
                  <p>Email: <span className="text-emerald-300">{createdStaffCreds.email}</span></p>
                  <p>Temporary Password: <strong className="text-white select-all bg-emerald-900/60 px-1.5 py-0.5 rounded">{createdStaffCreds.pass}</strong></p>
                </div>
                <p className="text-[11px] text-mute">
                  Provide these credentials to your staff member so they can log in at <code>/login</code> and register walk-in donors.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStaffModalOpen(false)
                    setCreatedStaffCreds(null)
                  }}
                  className="w-full rounded-lg bg-blood py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateStaff} className="space-y-4">
                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                    Full Name <span className="text-blood">*</span>
                  </label>
                  <input
                    type="text"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="e.g. Tariq Mehmood"
                    required
                    className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                    Email Address <span className="text-blood">*</span>
                  </label>
                  <input
                    type="email"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="staff@hospital.org"
                    required
                    className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="03001234567"
                    className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                    Custom Password <span className="text-faint">(Optional, min 8 chars)</span>
                  </label>
                  <input
                    type="password"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="Leave blank for auto-generated password"
                    className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStaffModalOpen(false)}
                    className="rounded-lg border border-line bg-raised px-4 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={staffSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{staffSubmitting ? 'Creating...' : 'Create Staff Account'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-blood" />
                <h4 className="text-base font-bold text-bone">Edit Staff Member</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg p-1 text-faint hover:text-bone transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editStaffError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-blood/40 bg-blood/10 p-3 text-xs text-bone">
                <TriangleAlert className="h-4 w-4 shrink-0 text-blood mt-0.5" />
                <span>{editStaffError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateStaff} className="space-y-4">
              <div className="space-y-1">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                  Full Name <span className="text-blood">*</span>
                </label>
                <input
                  type="text"
                  value={editStaffName}
                  onChange={(e) => setEditStaffName(e.target.value)}
                  required
                  className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                  Email Address <span className="text-blood">*</span>
                </label>
                <input
                  type="email"
                  value={editStaffEmail}
                  onChange={(e) => setEditStaffEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editStaffPhone}
                  onChange={(e) => setEditStaffPhone(e.target.value)}
                  className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-[10px] uppercase tracking-wider text-mute">
                  New Password <span className="text-faint">(Optional, leave blank to keep current)</span>
                </label>
                <input
                  type="password"
                  value={editStaffPassword}
                  onChange={(e) => setEditStaffPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-xl border border-line bg-raised/60 py-2 px-3 text-sm text-bone placeholder-faint focus:border-blood focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="rounded-lg border border-line bg-raised px-4 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editStaffSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{editStaffSubmitting ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete/Deactivate Staff Modal */}
      {staffToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blood/40 bg-blood/10 text-blood">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-bone">Remove Staff Member</h4>
                <p className="font-mono text-[11px] text-blood uppercase">Roster Removal</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-mute leading-relaxed">
              <p>
                Are you sure you want to remove <strong className="text-bone font-semibold">{staffToDelete.name}</strong> ({staffToDelete.email}) from your staff roster?
              </p>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200 leading-relaxed">
                🔒 Their account will be deactivated and can no longer log in. All donors they registered will remain permanently preserved in the central emergency database and audit logs for Admin verification.
              </div>

              {deleteStaffError && (
                <div className="flex items-start gap-2 rounded-xl border border-blood/40 bg-blood/10 p-3 text-xs text-bone">
                  <TriangleAlert className="h-4 w-4 shrink-0 text-blood mt-0.5" />
                  <span>{deleteStaffError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStaffToDelete(null)}
                disabled={deletingStaff}
                className="rounded-lg border border-line bg-raised px-4 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteStaff}
                disabled={deletingStaff}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-all disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deletingStaff ? 'Removing...' : 'Remove Staff Member'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
