'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { useRouter } from 'next/navigation'
import api from '@/lib/api'
import {
  BadgeCheck,
  Building2,
  Clock,
  Inbox,
  ShieldAlert,
  Users,
  CheckCircle2,
  Trash2,
  Layers,
  Activity,
  HeartHandshake,
  TrendingUp,
  AlertTriangle,
  FileCheck,
  XCircle,
  BarChart2,
  Search,
  ArrowRightLeft,
  ShieldCheck,
  UserPlus,
  RefreshCw,
  Eye,
  History,
  FileSpreadsheet,
  AlertCircle
} from 'lucide-react'
import { Texture } from '@/components/fk'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'

dayjs.extend(relativeTime)

interface Stats {
  totalUsers: number
  totalDonors: number
  totalHospitals: number
  totalRequests: number
  totalMatches: number
  pendingVerification: number
  totalStaff?: number
}

interface Hospital {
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
  requests: { id: string }[]
}

interface User {
  id: string
  name: string | null
  email: string
  role: string
  city: string
  phone: string | null
  createdAt: string
  staffProfile?: {
    id: string
    createdByHospital?: { name: string } | null
    createdByAdmin?: { name: string } | null
  } | null
}

interface StaffMember {
  id: string
  userId: string
  name: string
  email: string
  phone: string | null
  city: string
  role: string
  isActive?: boolean
  provenanceType: 'HOSPITAL' | 'ADMIN'
  hospital: { id: string; name: string; licenseNo: string; address: string } | null
  admin: { id: string; name: string; email: string } | null
  totalDonorsRegistered: number
  createdAt: string
}

interface StaffRegistrationAudit {
  id: string
  registeredAt: string
  staff: {
    user: { name: string; email: string; phone: string | null }
    createdByHospital: { name: string } | null
    createdByAdmin: { name: string } | null
  }
  donor: {
    bloodGroup: string
    user: { name: string; email: string; phone: string | null; city: string }
  }
}

interface CandidateAccessAudit {
  id: string
  accessedAt: string
  hospital: { name: string; licenseNo: string; address: string }
  donor: {
    bloodGroup: string
    user: { name: string; email: string; phone: string | null; city: string }
  }
  request: {
    bloodGroup: string
    urgency: string
    status: string
  }
}

interface RoleChangeAudit {
  id: string
  changedAt: string
  oldRole: string
  newRole: string
  admin: { name: string; email: string }
  targetUser: { name: string; email: string; phone: string | null; city: string }
}

interface BloodRequest {
  id: string
  bloodGroup: string
  units: number
  urgency: string
  status: string
  hospital: { name: string; user?: { email: string; city?: string } }
  matches: any[]
  createdAt: string
}

interface InventoryStock {
  id: string
  bloodGroup: string
  units: number
}

const bloodGroupLabels: Record<string, string> = {
  A_POS: 'A+',
  A_NEG: 'A−',
  B_POS: 'B+',
  B_NEG: 'B−',
  AB_POS: 'AB+',
  AB_NEG: 'AB−',
  O_POS: 'O+',
  O_NEG: 'O−'
}

type Tab = 'OVERVIEW' | 'HOSPITALS' | 'USERS' | 'STAFF' | 'AUDIT' | 'REQUESTS' | 'SHORTAGE'
const TABS: Tab[] = ['OVERVIEW', 'HOSPITALS', 'USERS', 'STAFF', 'AUDIT', 'REQUESTS', 'SHORTAGE']

type AuditSubTab = 'STAFF_REGS' | 'CANDIDATE_ACCESS' | 'ROLE_CHANGES'

export default function AdminDashboard() {
  const router = useRouter()
  const { user } = useAuthStore()

  const [stats, setStats] = useState<Stats | null>(null)
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [requests, setRequests] = useState<BloodRequest[]>([])
  const [predictions, setPredictions] = useState<any[]>([])
  const [predictionsLoading, setPredictionsLoading] = useState(false)
  const [predictionsError, setPredictionsError] = useState<string | null>(null)

  // Audit state
  const [auditSubTab, setAuditSubTab] = useState<AuditSubTab>('STAFF_REGS')
  const [staffRegistrations, setStaffRegistrations] = useState<StaffRegistrationAudit[]>([])
  const [candidateAccessLogs, setCandidateAccessLogs] = useState<CandidateAccessAudit[]>([])
  const [roleChangeLogs, setRoleChangeLogs] = useState<RoleChangeAudit[]>([])

  // Search state
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [isSearching, setIsSearching] = useState(false)

  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('OVERVIEW')
  const [verifyingId, setVerifyingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Role transition modal state
  const [roleTarget, setRoleTarget] = useState<User | null>(null)
  const [newRoleRequested, setNewRoleRequested] = useState<'DONOR' | 'STAFF' | null>(null)
  const [roleTransitionLoading, setRoleTransitionLoading] = useState(false)
  const [roleTransitionError, setRoleTransitionError] = useState<string | null>(null)

  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    if (!user) {
      router.push('/login')
      return
    }
    if (user.role !== 'ADMIN') {
      router.push('/')
      return
    }
    fetchAll()
  }, [hydrated, user])

  const fetchShortagePredictions = async () => {
    try {
      setPredictionsLoading(true)
      setPredictionsError(null)
      const res = await api.get('/api/map/shortage')
      setPredictions(res.data?.predictions || [])
    } catch (err: any) {
      console.warn('Failed to fetch shortage predictions:', err)
      setPredictionsError(
        err?.response?.data?.message || 'AI shortage prediction engine is currently unreachable.'
      )
      setPredictions([])
    } finally {
      setPredictionsLoading(false)
    }
  }

  const fetchAll = async () => {
    try {
      // 1. Fetch core platform operational data using Promise.allSettled
      // Guarantees that any single failing endpoint or network hiccup NEVER zero-out or fail the entire dashboard
      const [
        statsRes,
        hospitalsRes,
        usersRes,
        requestsRes,
        staffRes,
        staffRegsRes,
        candidateRes,
        roleChangesRes
      ] = await Promise.allSettled([
        api.get('/api/admin/stats'),
        api.get('/api/admin/hospitals'),
        api.get('/api/admin/users'),
        api.get('/api/admin/requests'),
        api.get('/api/admin/staff'),
        api.get('/api/admin/audit/staff-registrations'),
        api.get('/api/admin/audit/candidate-access'),
        api.get('/api/admin/audit/role-changes'),
      ])

      if (statsRes.status === 'fulfilled' && statsRes.value.data?.stats) {
        setStats(statsRes.value.data.stats)
      }
      if (hospitalsRes.status === 'fulfilled') {
        setHospitals(hospitalsRes.value.data?.hospitals || [])
      }
      if (usersRes.status === 'fulfilled') {
        setUsers(usersRes.value.data?.users || [])
      }
      if (requestsRes.status === 'fulfilled') {
        setRequests(requestsRes.value.data?.requests || [])
      }
      if (staffRes.status === 'fulfilled') {
        setStaffMembers(staffRes.value.data?.staff || [])
      }
      if (staffRegsRes.status === 'fulfilled') {
        setStaffRegistrations(staffRegsRes.value.data?.registrations || [])
      }
      if (candidateRes.status === 'fulfilled') {
        setCandidateAccessLogs(candidateRes.value.data?.logs || [])
      }
      if (roleChangesRes.status === 'fulfilled') {
        setRoleChangeLogs(roleChangesRes.value.data?.logs || [])
      }
    } catch (err) {
      console.error('Admin fetch error:', err)
    } finally {
      setLoading(false)
    }

    // 2. Separate AI request dispatched independently so AI failure only affects the AI tab, never core stats
    fetchShortagePredictions()
  }

  useEffect(() => {
    if (activeTab === 'SHORTAGE' && predictions.length === 0 && !predictionsLoading && !predictionsError) {
      fetchShortagePredictions()
    }
  }, [activeTab])

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    try {
      setIsSearching(true)
      const res = await api.get('/api/admin/users/search', {
        params: {
          q: searchQuery.trim() || undefined,
          role: roleFilter !== 'ALL' ? roleFilter : undefined
        }
      })
      setUsers(res.data.users || [])
    } catch (err) {
      console.error('Search users error:', err)
    } finally {
      setIsSearching(false)
    }
  }

  const resetSearch = async () => {
    setSearchQuery('')
    setRoleFilter('ALL')
    try {
      setIsSearching(true)
      const res = await api.get('/api/admin/users')
      setUsers(res.data.users || [])
    } catch (err) {
      console.error(err)
    } finally {
      setIsSearching(false)
    }
  }

  const toggleVerify = async (id: string) => {
    setVerifyingId(id)
    try {
      await api.put(`/api/admin/hospitals/${id}/verify`)
      setHospitals((prev) =>
        prev.map((h) => (h.id === id ? { ...h, verified: !h.verified } : h))
      )
      const statsRes = await api.get('/api/admin/stats')
      setStats(statsRes.data.stats)
    } catch (err) {
      console.error('Failed to toggle verification:', err)
    } finally {
      setVerifyingId(null)
    }
  }

  const deleteHospital = async (id: string) => {
    if (!confirm('Are you sure? This will permanently delete this hospital and all its blood requests and stock records.')) {
      return
    }
    setDeletingId(id)
    try {
      await api.delete(`/api/admin/hospitals/${id}`)
      setHospitals((prev) => prev.filter((h) => h.id !== id))
      const statsRes = await api.get('/api/admin/stats')
      setStats(statsRes.data.stats)
    } catch (err) {
      console.error('Failed to delete hospital:', err)
    } finally {
      setDeletingId(null)
    }
  }

  const confirmDeleteUser = async () => {
    if (!userToDelete) return
    setDeletingUserId(userToDelete.id)
    setDeleteError(null)
    try {
      await api.delete(`/api/admin/users/${userToDelete.id}`)
      setUsers((prev) => prev.filter((u) => u.id !== userToDelete.id))
      setHospitals((prev) => prev.filter((h) => h.user?.email !== userToDelete.email))
      setStaffMembers((prev) => prev.filter((s) => s.userId !== userToDelete.id))
      const statsRes = await api.get('/api/admin/stats')
      setStats(statsRes.data.stats)
      setUserToDelete(null)
    } catch (err: any) {
      console.error('Failed to delete user:', err)
      setDeleteError(err?.response?.data?.message || 'Failed to delete user account.')
    } finally {
      setDeletingUserId(null)
    }
  }

  const confirmRoleTransition = async () => {
    if (!roleTarget || !newRoleRequested) return
    setRoleTransitionError(null)
    try {
      setRoleTransitionLoading(true)
      const res = await api.patch(`/api/admin/users/${roleTarget.id}/role`, {
        role: newRoleRequested
      })

      // Update in users list
      setUsers((prev) =>
        prev.map((u) => (u.id === roleTarget.id ? { ...u, role: newRoleRequested } : u))
      )

      // Refresh staff and role changes
      const [staffRes, roleChangesRes, statsRes] = await Promise.all([
        api.get('/api/admin/staff'),
        api.get('/api/admin/audit/role-changes'),
        api.get('/api/admin/stats'),
      ])
      setStaffMembers(staffRes.data.staff || [])
      setRoleChangeLogs(roleChangesRes.data.logs || [])
      setStats(statsRes.data.stats)

      setRoleTarget(null)
      setNewRoleRequested(null)
    } catch (err: any) {
      console.error('Role transition failed:', err)
      setRoleTransitionError(err?.response?.data?.message || 'Role transition failed.')
    } finally {
      setRoleTransitionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-2 w-48 animate-pulse rounded-full bg-raised" />
          <p className="font-mono text-xs uppercase tracking-widest text-faint">
            Loading admin dashboard...
          </p>
        </div>
      </div>
    )
  }

  const tabCount: Record<Tab, number | null> = {
    OVERVIEW: null,
    HOSPITALS: hospitals.length,
    USERS: users.length,
    STAFF: staffMembers.length,
    AUDIT: staffRegistrations.length + candidateAccessLogs.length + roleChangeLogs.length,
    REQUESTS: requests.length,
    SHORTAGE: predictions.length,
  }

  return (
    <div className="relative min-h-screen overflow-hidden pb-32 bg-ink">
      <Texture ember={true} grid={true} noise={true} />

      <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
        {/* Masthead */}
        <div className="relative flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
          <span aria-hidden className="absolute -bottom-px left-0 h-px w-14 bg-blood" />
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="flex h-2 w-2 rounded-full bg-blood" />
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-blood">
                Admin Console
              </p>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-bone sm:text-4xl">
              ForiKhoon Admin Dashboard
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-mute">
              Platform administration, staff provenance, walk-in donor audits, hospital verification, and shortage telemetry.
            </p>
          </div>

          {stats && stats.pendingVerification > 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-xs text-warn">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                <strong className="font-mono font-bold text-bone">
                  {stats.pendingVerification}
                </strong>{' '}
                hospital{stats.pendingVerification > 1 ? 's' : ''} waiting for verification
              </span>
            </div>
          )}
        </div>

        {/* Console Layout: Navigation Rail + Tab Content */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
          {/* Navigation Sidebar */}
          <nav aria-label="Admin console navigation">
            <div className="flex overflow-x-auto rounded-xl border border-line bg-surface p-1.5 lg:flex-col lg:space-y-1">
              {TABS.map((tab) => {
                const active = activeTab === tab
                const count = tabCount[tab]

                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left font-mono text-xs uppercase tracking-wider transition ${
                      active
                        ? 'bg-raised text-bone shadow-sm border border-line'
                        : 'text-faint hover:bg-raised/40 hover:text-mute'
                    }`}
                  >
                    <span>{tab}</span>
                    {count !== null && (
                      <span
                        className={`rounded px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                          active
                            ? 'bg-blood/20 text-blood font-bold'
                            : 'bg-surface text-faint border border-line-soft'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Tab Workspaces */}
          <div className="min-w-0">
            {/* ── OVERVIEW TAB ────────────────────────────────────────────── */}
            {activeTab === 'OVERVIEW' && (() => {
              const effectiveStats: Stats = stats || {
                totalUsers: users.length,
                totalDonors: users.filter((u) => u.role === 'DONOR').length,
                totalHospitals: hospitals.length,
                totalRequests: requests.length,
                totalMatches: 0,
                pendingVerification: hospitals.filter((h) => !h.verified).length,
                totalStaff: staffMembers.length,
              }

              return (
                <div className="space-y-8">
                  {/* 6 Key Telemetry Tiles */}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Total Users
                        </span>
                        <Users className="h-4 w-4" />
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-bone">
                        {effectiveStats.totalUsers}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">All registered accounts</p>
                    </div>

                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Registered Donors
                        </span>
                        <HeartHandshake className="h-4 w-4 text-blood" />
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-blood">
                        {effectiveStats.totalDonors}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">Available blood donors</p>
                    </div>

                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Hospitals
                        </span>
                        <Building2 className="h-4 w-4" />
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-bone">
                        {effectiveStats.totalHospitals}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">Registered hospitals</p>
                    </div>

                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Blood Bank Staff
                        </span>
                        <ShieldCheck className="h-4 w-4 text-blood" />
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-blood">
                        {effectiveStats.totalStaff ?? staffMembers.length}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">Active walk-in operators</p>
                    </div>

                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Blood Requests
                        </span>
                        <Inbox className="h-4 w-4 text-blood" />
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-blood">
                        {effectiveStats.totalRequests}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">Total requests posted</p>
                    </div>

                    <div className="rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center justify-between text-faint">
                        <span className="font-mono text-[10px] uppercase tracking-widest">
                          Pending Verification
                        </span>
                        <Clock className="h-4 w-4 text-warn" />
                      </div>
                      <p
                        className={`mt-3 font-mono text-3xl font-bold tracking-tight ${
                          effectiveStats.pendingVerification > 0 ? 'text-warn' : 'text-bone'
                        }`}
                      >
                        {effectiveStats.pendingVerification}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-faint">Hospitals awaiting approval</p>
                    </div>
                  </div>

                  {/* Quick Action & Network Health Card */}
                  <div className="rounded-xl border border-line bg-surface p-6">
                    <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                      Platform Rules & Provenance Governance
                    </h3>
                    <div className="mt-4 grid gap-4 text-xs leading-relaxed text-mute sm:grid-cols-2">
                      <div className="rounded-lg border border-line bg-raised p-4">
                        <p className="font-semibold text-bone">Staff Provenance Strict Invariant</p>
                        <p className="mt-1">
                          Every staff account must be linked to either a verified hospital or an admin sponsor. Public self-service signup for STAFF is strictly blocked.
                        </p>
                      </div>
                      <div className="rounded-lg border border-line bg-raised p-4">
                        <p className="font-semibold text-bone">Safe Role Transitions</p>
                        <p className="mt-1">
                          Admins can bidirectionally promote/revert between DONOR and STAFF. Role escalation to ADMIN is completely prohibited in application logic.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* ── HOSPITALS TAB ───────────────────────────────────────────── */}
            {activeTab === 'HOSPITALS' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                    Registered Hospitals ({hospitals.length})
                  </h3>
                  <span className="font-mono text-[11px] text-faint">Hospital Verification</span>
                </div>

                {hospitals.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <Building2 className="mx-auto h-8 w-8 text-faint" />
                    <p className="mt-4 text-sm font-medium text-bone">No hospitals registered yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {hospitals.map((hospital) => (
                      <div
                        key={hospital.id}
                        className={`rounded-xl border p-5 transition-colors ${
                          !hospital.verified
                            ? 'border-warn/30 bg-warn/[0.02]'
                            : 'border-line bg-surface hover:border-line/80'
                        }`}
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h4 className="font-medium text-bone">{hospital.name}</h4>
                              {hospital.verified ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-raised px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-bone">
                                  <BadgeCheck className="h-3 w-3 text-bone" />
                                  Verified
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-warn/30 bg-warn/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-warn">
                                  <Clock className="h-3 w-3 text-warn" />
                                  Pending Verification
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-mute">{hospital.address}</p>
                            <p className="mt-2 font-mono text-[11px] text-faint">
                              License: <strong className="text-bone">{hospital.licenseNo}</strong> ·{' '}
                              City: {hospital.user?.city || 'N/A'} · Email:{' '}
                              {hospital.user?.email || 'N/A'} · Requests:{' '}
                              {hospital.requests?.length || 0}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleVerify(hospital.id)}
                              disabled={verifyingId === hospital.id}
                              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 font-mono text-xs uppercase tracking-wider transition ${
                                hospital.verified
                                  ? 'border border-line bg-raised text-faint hover:text-bone'
                                  : 'bg-blood text-white font-semibold shadow hover:bg-blood-dark'
                              } disabled:opacity-50 cursor-pointer`}
                            >
                              <FileCheck className="h-3.5 w-3.5" />
                              {verifyingId === hospital.id
                                ? 'Updating...'
                                : hospital.verified
                                ? 'Revoke Verification'
                                : 'Verify Hospital'}
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteHospital(hospital.id)}
                              disabled={deletingId === hospital.id}
                              aria-label="Delete hospital"
                              className="inline-flex items-center justify-center rounded-md border border-blood/30 bg-blood/10 p-2 text-blood transition hover:bg-blood/20 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── USERS TAB (WITH UNIVERSAL SEARCH & ROLE PROMOTION) ───────── */}
            {activeTab === 'USERS' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4 gap-3">
                  <div>
                    <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                      User Management ({users.length})
                    </h3>
                    <p className="text-xs text-mute mt-0.5">
                      Search across all users by name, email, phone, city, and role.
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-faint">Live Platform Accounts</span>
                </div>

                {/* Universal Search Form */}
                <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-faint">
                      <Search className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, email, phone, or city..."
                      className="w-full rounded-xl border border-line bg-raised/60 py-2 pl-9 pr-3 text-xs text-bone placeholder-faint focus:border-blood focus:outline-none"
                    />
                  </div>

                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="rounded-xl border border-line bg-raised py-2 px-3 text-xs text-bone focus:border-blood focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="DONOR">DONOR</option>
                    <option value="STAFF">STAFF</option>
                    <option value="HOSPITAL">HOSPITAL</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>

                  <button
                    type="submit"
                    disabled={isSearching}
                    className="rounded-xl bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSearching ? 'Searching...' : 'Search'}
                  </button>

                  {(searchQuery || roleFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={resetSearch}
                      className="rounded-xl border border-line bg-raised px-3 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </form>

                {users.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <Users className="mx-auto h-8 w-8 text-faint" />
                    <p className="mt-4 text-sm font-medium text-bone">No users match your criteria</p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-line bg-surface">
                    <div className="grid grid-cols-[1.2fr_5.5rem_7rem_3.5rem] border-b border-line px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-faint sm:grid-cols-[1.2fr_5.5rem_6rem_6.5rem_7rem_3.5rem]">
                      <span>User</span>
                      <span className="text-center">Role</span>
                      <span className="hidden text-center sm:block">City</span>
                      <span className="hidden sm:block">Phone</span>
                      <span className="text-center">Role Action</span>
                      <span className="text-right">Action</span>
                    </div>

                    <div className="divide-y divide-line">
                      {users.map((u) => (
                        <div
                          key={u.id}
                          className="grid grid-cols-[1.2fr_5.5rem_7rem_3.5rem] items-center px-4 py-3.5 sm:grid-cols-[1.2fr_5.5rem_6rem_6.5rem_7rem_3.5rem]"
                        >
                          <div className="min-w-0 pr-3">
                            <p className="truncate font-medium text-bone">{u.name || 'Unnamed'}</p>
                            <p className="truncate font-mono text-[11px] text-faint">{u.email}</p>
                          </div>

                          <div className="text-center">
                            <span
                              className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                                u.role === 'ADMIN'
                                  ? 'border border-blood/40 bg-blood/20 text-blood font-bold'
                                  : u.role === 'STAFF'
                                  ? 'border border-amber-500/40 bg-amber-500/10 text-amber-300 font-bold'
                                  : u.role === 'HOSPITAL'
                                  ? 'border border-line bg-raised text-bone'
                                  : 'border border-line-soft bg-surface text-mute'
                              }`}
                            >
                              {u.role}
                            </span>
                          </div>

                          <div className="hidden text-center font-mono text-xs text-mute sm:block">
                            {u.city || '—'}
                          </div>

                          <div className="hidden font-mono text-xs text-mute sm:block truncate">
                            {u.phone || '—'}
                          </div>

                          {/* Role Transition Action */}
                          <div className="text-center">
                            {u.role === 'DONOR' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRoleTarget(u)
                                  setNewRoleRequested('STAFF')
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                <span>To Staff</span>
                              </button>
                            ) : u.role === 'STAFF' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRoleTarget(u)
                                  setNewRoleRequested('DONOR')
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-line bg-raised px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-mute hover:text-bone hover:border-line-soft transition-colors cursor-pointer"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                <span>To Donor</span>
                              </button>
                            ) : (
                              <span className="font-mono text-[10px] text-faint">—</span>
                            )}
                          </div>

                          <div className="text-right">
                            {u.id === user?.id ? (
                              <span className="font-mono text-[10px] text-faint uppercase" title="Current Admin">
                                You
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setUserToDelete(u)}
                                disabled={deletingUserId === u.id}
                                aria-label={`Delete ${u.name || u.email}`}
                                title="Delete user"
                                className="inline-flex items-center justify-center rounded-md border border-blood/30 bg-blood/10 p-1.5 text-blood hover:bg-blood/20 transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── STAFF TAB (NEW: PROVENANCE TRACKING) ────────────────────── */}
            {activeTab === 'STAFF' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                      Blood Bank Staff Accounts ({staffMembers.length})
                    </h3>
                    <p className="text-xs text-mute mt-0.5">
                      Provenance tracking: whether staff were created by a verified hospital or promoted by an admin.
                    </p>
                  </div>
                  <button
                    onClick={fetchAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-mute hover:text-bone transition-colors"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Refresh</span>
                  </button>
                </div>

                {staffMembers.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <ShieldCheck className="mx-auto h-8 w-8 text-faint" />
                    <p className="mt-4 text-sm font-medium text-bone">No staff accounts found</p>
                    <p className="mt-1 text-xs text-mute">
                      Staff accounts are provisioned by verified hospitals or promoted from donors by admins.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {staffMembers.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-line bg-surface p-4 sm:p-5 transition hover:border-line-soft space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-semibold text-bone">{s.name}</h4>
                              <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] uppercase font-bold text-amber-300">
                                STAFF
                              </span>
                              {s.isActive === false ? (
                                <span className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-mono text-[9px] uppercase font-bold text-rose-300">
                                  DEACTIVATED
                                </span>
                              ) : (
                                <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] uppercase font-bold text-emerald-300">
                                  ACTIVE
                                </span>
                              )}
                              {s.provenanceType === 'HOSPITAL' ? (
                                <span className="inline-flex items-center gap-1 rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-[10px] text-bone">
                                  <Building2 className="h-3 w-3 text-blood" />
                                  <span>Hospital Created: <strong>{s.hospital?.name || 'Hospital'}</strong></span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-[10px] text-bone">
                                  <ShieldCheck className="h-3 w-3 text-blood" />
                                  <span>Admin Promoted: <strong>{s.admin?.name || 'Admin'}</strong></span>
                                </span>
                              )}
                            </div>

                            <p className="mt-1 font-mono text-xs text-faint">
                              Email: <span className="text-bone">{s.email}</span> · Phone: <span className="text-bone">{s.phone || 'N/A'}</span> · City: <span className="text-bone">{s.city}</span> · Added: {dayjs(s.createdAt).fromNow()}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right font-mono text-xs">
                              <span className="text-faint block text-[10px] uppercase">Walk-in Registrations</span>
                              <strong className="text-blood text-sm">{s.totalDonorsRegistered}</strong>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                const matchedUser = users.find((u) => u.id === s.userId)
                                if (matchedUser) {
                                  setRoleTarget(matchedUser)
                                  setNewRoleRequested('DONOR')
                                } else {
                                  setRoleTarget({
                                    id: s.userId,
                                    name: s.name,
                                    email: s.email,
                                    phone: s.phone,
                                    city: s.city,
                                    role: 'STAFF',
                                    createdAt: s.createdAt,
                                  })
                                  setNewRoleRequested('DONOR')
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-raised px-3 py-1.5 font-mono text-xs text-mute hover:text-bone hover:border-line-soft transition-colors cursor-pointer"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              <span>Revert to Donor</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── AUDIT TAB (NEW: AUDIT LOGS) ──────────────────────────────── */}
            {activeTab === 'AUDIT' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4 gap-3">
                  <div>
                    <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                      System Audit Logs
                    </h3>
                    <p className="text-xs text-mute mt-0.5">
                      Immutable action logs: walk-in donor registrations, hospital candidate access, and role changes.
                    </p>
                  </div>

                  {/* Audit Sub-navigation */}
                  <div className="flex rounded-lg border border-line bg-surface p-1">
                    <button
                      type="button"
                      onClick={() => setAuditSubTab('STAFF_REGS')}
                      className={`rounded-md px-3 py-1 font-mono text-xs uppercase transition cursor-pointer ${
                        auditSubTab === 'STAFF_REGS'
                          ? 'bg-raised text-bone border border-line'
                          : 'text-faint hover:text-mute'
                      }`}
                    >
                      Walk-in Regs ({staffRegistrations.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditSubTab('CANDIDATE_ACCESS')}
                      className={`rounded-md px-3 py-1 font-mono text-xs uppercase transition cursor-pointer ${
                        auditSubTab === 'CANDIDATE_ACCESS'
                          ? 'bg-raised text-bone border border-line'
                          : 'text-faint hover:text-mute'
                      }`}
                    >
                      Candidate Access ({candidateAccessLogs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditSubTab('ROLE_CHANGES')}
                      className={`rounded-md px-3 py-1 font-mono text-xs uppercase transition cursor-pointer ${
                        auditSubTab === 'ROLE_CHANGES'
                          ? 'bg-raised text-bone border border-line'
                          : 'text-faint hover:text-mute'
                      }`}
                    >
                      Role Changes ({roleChangeLogs.length})
                    </button>
                  </div>
                </div>

                {/* Sub-view 1: Walk-in Registrations */}
                {auditSubTab === 'STAFF_REGS' && (
                  <div className="space-y-3">
                    {staffRegistrations.length === 0 ? (
                      <div className="rounded-xl border border-line bg-surface p-12 text-center">
                        <FileSpreadsheet className="mx-auto h-8 w-8 text-faint" />
                        <p className="mt-3 text-sm font-medium text-bone">No walk-in registrations logged</p>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface">
                        <div className="grid grid-cols-[1fr_1fr_6rem] border-b border-line px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-faint sm:grid-cols-[1.2fr_1.2fr_5rem_7rem]">
                          <span>Staff Member</span>
                          <span>Registered Donor</span>
                          <span className="hidden sm:block text-center">Blood Group</span>
                          <span className="text-right">Timestamp</span>
                        </div>
                        <div className="divide-y divide-line">
                          {staffRegistrations.map((reg) => (
                            <div
                              key={reg.id}
                              className="grid grid-cols-[1fr_1fr_6rem] items-center px-4 py-3 sm:grid-cols-[1.2fr_1.2fr_5rem_7rem]"
                            >
                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">
                                  {reg.staff?.user?.name || 'Staff Member'}
                                </p>
                                <p className="font-mono text-[10px] text-faint truncate">
                                  {reg.staff?.user?.email}
                                </p>
                              </div>

                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">
                                  {reg.donor?.user?.name || 'Donor'}
                                </p>
                                <p className="font-mono text-[10px] text-mute truncate">
                                  {reg.donor?.user?.phone || 'No phone'} · {reg.donor?.user?.city}
                                </p>
                              </div>

                              <div className="hidden sm:block text-center">
                                <span className="font-mono text-xs font-bold text-blood">
                                  {bloodGroupLabels[reg.donor?.bloodGroup] || reg.donor?.bloodGroup}
                                </span>
                              </div>

                              <div className="text-right font-mono text-[11px] text-faint">
                                {dayjs(reg.registeredAt).fromNow()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-view 2: Candidate List Access */}
                {auditSubTab === 'CANDIDATE_ACCESS' && (
                  <div className="space-y-3">
                    {candidateAccessLogs.length === 0 ? (
                      <div className="rounded-xl border border-line bg-surface p-12 text-center">
                        <Eye className="mx-auto h-8 w-8 text-faint" />
                        <p className="mt-3 text-sm font-medium text-bone">No candidate access logs recorded</p>
                        <p className="mt-1 text-xs text-mute">
                          Access logs are generated whenever a hospital views contact info for an accepted donor.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface">
                        <div className="grid grid-cols-[1fr_1fr_6rem] border-b border-line px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-faint sm:grid-cols-[1.2fr_1.2fr_5.5rem_7rem]">
                          <span>Hospital Facility</span>
                          <span>Donor Contact Viewed</span>
                          <span className="hidden sm:block text-center">Request</span>
                          <span className="text-right">Accessed</span>
                        </div>
                        <div className="divide-y divide-line">
                          {candidateAccessLogs.map((log) => (
                            <div
                              key={log.id}
                              className="grid grid-cols-[1fr_1fr_6rem] items-center px-4 py-3 sm:grid-cols-[1.2fr_1.2fr_5.5rem_7rem]"
                            >
                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">{log.hospital?.name}</p>
                                <p className="font-mono text-[10px] text-faint truncate">{log.hospital?.licenseNo}</p>
                              </div>

                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">{log.donor?.user?.name}</p>
                                <p className="font-mono text-[10px] text-mute truncate">{log.donor?.user?.phone || 'On file'}</p>
                              </div>

                              <div className="hidden sm:block text-center">
                                <span className="font-mono text-[10px] text-blood font-bold">
                                  {bloodGroupLabels[log.request?.bloodGroup] || log.request?.bloodGroup}
                                </span>
                              </div>

                              <div className="text-right font-mono text-[11px] text-faint">
                                {dayjs(log.accessedAt).fromNow()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-view 3: Role Changes */}
                {auditSubTab === 'ROLE_CHANGES' && (
                  <div className="space-y-3">
                    {roleChangeLogs.length === 0 ? (
                      <div className="rounded-xl border border-line bg-surface p-12 text-center">
                        <History className="mx-auto h-8 w-8 text-faint" />
                        <p className="mt-3 text-sm font-medium text-bone">No role changes logged yet</p>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface">
                        <div className="grid grid-cols-[1fr_1fr_6rem] border-b border-line px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-faint sm:grid-cols-[1fr_1.2fr_7rem_7rem]">
                          <span>Acting Admin</span>
                          <span>Target User</span>
                          <span className="text-center">Transition</span>
                          <span className="text-right">Changed</span>
                        </div>
                        <div className="divide-y divide-line">
                          {roleChangeLogs.map((log) => (
                            <div
                              key={log.id}
                              className="grid grid-cols-[1fr_1fr_6rem] items-center px-4 py-3 sm:grid-cols-[1fr_1.2fr_7rem_7rem]"
                            >
                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">{log.admin?.name || log.admin?.email}</p>
                              </div>

                              <div className="min-w-0 pr-3">
                                <p className="font-semibold text-bone text-xs truncate">{log.targetUser?.name || log.targetUser?.email}</p>
                                <p className="font-mono text-[10px] text-faint truncate">{log.targetUser?.city}</p>
                              </div>

                              <div className="text-center font-mono text-[11px]">
                                <span className="text-mute">{log.oldRole}</span>
                                <span className="text-blood mx-1 font-bold">&rarr;</span>
                                <span className="text-amber-300 font-bold">{log.newRole}</span>
                              </div>

                              <div className="text-right font-mono text-[11px] text-faint">
                                {dayjs(log.changedAt).fromNow()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── REQUESTS TAB ────────────────────────────────────────────── */}
            {activeTab === 'REQUESTS' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                    Blood Requests ({requests.length})
                  </h3>
                  <span className="font-mono text-[11px] text-faint">All Blood Requests</span>
                </div>

                {requests.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <Inbox className="mx-auto h-8 w-8 text-faint" />
                    <p className="mt-4 text-sm font-medium text-bone">No blood requests posted yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className={`rounded-xl border p-4 sm:p-5 transition ${
                          req.urgency === 'CRITICAL'
                            ? 'border-blood/40 bg-blood/[0.02]'
                            : 'border-line bg-surface'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-blood/30 bg-blood/10 font-mono text-lg font-bold text-blood">
                            {bloodGroupLabels[req.bloodGroup] || req.bloodGroup}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                                  req.urgency === 'CRITICAL'
                                    ? 'border border-blood/40 bg-blood/20 text-blood font-bold'
                                    : 'border border-line bg-raised text-warn'
                                }`}
                              >
                                {req.urgency}
                              </span>
                              <span className="rounded border border-line bg-raised px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-bone">
                                Status: {req.status}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-medium text-bone">
                              {req.hospital?.name || 'Unknown Hospital'}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-faint">
                              Bags Needed: <strong className="text-bone">{req.units}</strong> · City:{' '}
                              {req.hospital?.user?.city || 'N/A'} · Donors Notified:{' '}
                              {req.matches?.length || 0} · Posted:{' '}
                              {new Date(req.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── SHORTAGE TAB ────────────────────────────────────────────── */}
            {activeTab === 'SHORTAGE' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-blood" />
                    <h3 className="font-mono text-xs uppercase tracking-wider text-bone">
                      Blood Shortage Forecast ({predictions.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-faint">AI Prediction Model</span>
                    <button
                      onClick={() => fetchShortagePredictions()}
                      disabled={predictionsLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-mute hover:border-blood/40 hover:text-bone disabled:opacity-50 transition"
                      title="Refresh AI Shortage Forecast"
                    >
                      <RefreshCw className={`h-3 w-3 ${predictionsLoading ? 'animate-spin text-blood' : ''}`} />
                      <span>{predictionsLoading ? 'Analyzing...' : 'Refresh AI'}</span>
                    </button>
                  </div>
                </div>

                {predictionsLoading && predictions.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <RefreshCw className="mx-auto h-8 w-8 text-blood animate-spin" />
                    <p className="mt-4 text-sm font-medium text-bone">
                      Generating AI Shortage Forecast...
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Querying 30-day blood request and donor availability data.
                    </p>
                  </div>
                ) : predictionsError ? (
                  <div className="rounded-xl border border-blood/40 bg-blood/[0.03] p-8 text-center space-y-3">
                    <AlertCircle className="mx-auto h-8 w-8 text-blood" />
                    <div>
                      <p className="text-sm font-medium text-bone">
                        AI Shortage Prediction Failed
                      </p>
                      <p className="mt-1 text-xs text-mute max-w-md mx-auto">
                        {predictionsError}
                      </p>
                    </div>
                    <div className="pt-2">
                      <button
                        onClick={() => fetchShortagePredictions()}
                        disabled={predictionsLoading}
                        className="inline-flex items-center gap-2 rounded-lg border border-blood/40 bg-blood/10 px-4 py-2 font-mono text-xs font-semibold text-blood hover:bg-blood/20 transition disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${predictionsLoading ? 'animate-spin' : ''}`} />
                        Retry AI Prediction
                      </button>
                    </div>
                  </div>
                ) : predictions.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-12 text-center">
                    <ShieldAlert className="mx-auto h-8 w-8 text-faint" />
                    <p className="mt-4 text-sm font-medium text-bone">
                      No shortage predictions available
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Shortage prediction model returned no data for the current 30-day window.
                    </p>
                    <div className="mt-4">
                      <button
                        onClick={() => fetchShortagePredictions()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-raised px-3 py-1.5 font-mono text-xs text-bone hover:border-blood/40 transition"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Run Prediction Analysis
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {predictions.map((pred) => (
                      <div
                        key={pred.bloodGroup}
                        className={`rounded-xl border p-4 sm:p-5 ${
                          pred.risk === 'CRITICAL'
                            ? 'border-blood/40 bg-blood/[0.03]'
                            : pred.risk === 'HIGH'
                            ? 'border-warn/30 bg-warn/[0.02]'
                            : 'border-line bg-surface'
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-raised font-mono text-lg font-bold text-blood">
                              {bloodGroupLabels[pred.bloodGroup] || pred.bloodGroup}
                            </div>
                            <div>
                              <p className="font-mono text-xs uppercase tracking-wider text-bone">
                                Blood Group {bloodGroupLabels[pred.bloodGroup] || pred.bloodGroup}
                              </p>
                              <p className="mt-1 font-mono text-xs text-faint">
                                30-Day Requests: <span className="text-bone">{pred.requestCount}</span> · Donors Available: <span className="text-bone">{pred.donorCount}</span> · Ratio: <span className="text-bone">{pred.ratio}</span>
                              </p>
                            </div>
                          </div>

                          <div>
                            <span
                              className={`inline-block rounded-md px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider ${
                                pred.risk === 'CRITICAL'
                                  ? 'border border-blood/40 bg-blood/20 text-blood'
                                  : pred.risk === 'HIGH'
                                  ? 'border border-warn/30 bg-warn/10 text-warn'
                                  : 'border border-line bg-raised text-bone'
                              }`}
                            >
                              Risk Level: {pred.risk}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin User Deletion Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-blood/40 bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blood/40 bg-blood/10 text-blood">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-bone">Delete User Account</h4>
                <p className="font-mono text-[11px] text-blood uppercase">Permanent Action</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-mute leading-relaxed">
              <p>
                Are you sure you want to permanently delete user{' '}
                <strong className="text-bone font-semibold">{userToDelete.name || userToDelete.email}</strong>{' '}
                (<span className="font-mono text-blood">{userToDelete.role}</span>)?
              </p>
              <div className="rounded-lg border border-blood/20 bg-blood/5 p-3 text-[11px] text-bone">
                ⚠️ All related records (staff registrations, candidate logs, and donor profile) will be permanently deleted.
              </div>

              {deleteError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blood/40 bg-blood/10 p-3 text-xs text-bone">
                  <AlertCircle className="h-4 w-4 shrink-0 text-blood mt-0.5" />
                  <span>{deleteError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUserToDelete(null)
                  setDeleteError(null)
                }}
                disabled={deletingUserId === userToDelete.id}
                className="rounded-lg border border-line bg-raised px-4 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteUser}
                disabled={deletingUserId === userToDelete.id}
                className="inline-flex items-center gap-2 rounded-lg bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-all disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deletingUserId === userToDelete.id ? 'Deleting...' : 'Delete User Account'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role Transition Confirmation Modal */}
      {roleTarget && newRoleRequested && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300">
                <ArrowRightLeft className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-bone">Confirm Role Transition</h4>
                <p className="font-mono text-[11px] text-amber-300 uppercase">
                  {roleTarget.role} &rarr; {newRoleRequested}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-mute leading-relaxed">
              <p>
                Change role for user <strong className="text-bone font-semibold">{roleTarget.name || roleTarget.email}</strong> from{' '}
                <span className="font-mono text-bone font-bold">{roleTarget.role}</span> to{' '}
                <span className="font-mono text-amber-300 font-bold">{newRoleRequested}</span>?
              </p>

              {newRoleRequested === 'STAFF' ? (
                <div className="rounded-lg border border-line bg-raised/40 p-3 text-[11px] text-bone space-y-1">
                  <p className="font-semibold text-amber-300">Staff Permissions Granted:</p>
                  <ul className="list-disc list-inside text-mute space-y-0.5">
                    <li>Access to the Walk-in Donor registration dashboard.</li>
                    <li>Can register physical donors present at blood bank or library.</li>
                    <li>Provenance will record your Admin ID as sponsor.</li>
                  </ul>
                </div>
              ) : (
                <div className="rounded-lg border border-line bg-raised/40 p-3 text-[11px] text-bone space-y-1">
                  <p className="font-semibold text-bone">Staff Access Revoked:</p>
                  <p className="text-mute">
                    This user will return to a standard DONOR role and can no longer register walk-in donors.
                  </p>
                </div>
              )}

              {roleTransitionError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blood/40 bg-blood/10 p-3 text-xs text-bone">
                  <AlertCircle className="h-4 w-4 shrink-0 text-blood mt-0.5" />
                  <span>{roleTransitionError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRoleTarget(null)
                  setNewRoleRequested(null)
                  setRoleTransitionError(null)
                }}
                disabled={roleTransitionLoading}
                className="rounded-lg border border-line bg-raised px-4 py-2 font-mono text-xs text-mute hover:text-bone transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRoleTransition}
                disabled={roleTransitionLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blood px-4 py-2 font-mono text-xs font-semibold text-white shadow hover:bg-blood-dark transition-all disabled:opacity-50 cursor-pointer"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>{roleTransitionLoading ? 'Updating Role...' : 'Confirm Transition'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
