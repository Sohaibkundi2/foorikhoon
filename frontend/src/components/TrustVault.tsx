'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  ShieldCheck,
  Camera,
  Lock,
  FileCheck2,
  Building2,
  CheckCircle2,
  ScanLine
} from 'lucide-react'

export default function TrustVault() {
  const [activeTab, setActiveTab] = useState<'hospital' | 'privacy'>('hospital')

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-surface/90 to-surface/40 p-5 sm:p-7 md:p-9 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)]">
      {/* Background ambient lighting */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-blood/10 blur-3xl"
      />

      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between border-b border-line-soft pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-blood">
              Trust & Verification
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-raised px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-bone">
              <CheckCircle2 className="h-3 w-3 text-blood" />
              100% Verified
            </span>
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-bone">
            Every match is <span className="font-serif italic font-normal text-blood">verified.</span>
          </h2>
          <p className="mt-1 max-w-xl text-xs sm:text-sm text-mute leading-relaxed">
            Verified hospitals in Tank and donor privacy protection for every donation.
          </p>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex rounded-xl border border-line bg-raised/80 p-1 self-start md:self-auto">
          <button
            onClick={() => setActiveTab('hospital')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'hospital'
                ? 'bg-blood text-white shadow'
                : 'text-mute hover:text-bone'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Verified Hospitals
          </button>
          <button
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-blood text-white shadow'
                : 'text-mute hover:text-bone'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Privacy
          </button>
        </div>
      </div>

      {/* Dynamic Tab Body */}
      <div className="mt-6">
        <AnimatePresence mode="wait">
                    {activeTab === 'hospital' && (
            <motion.div
              key="hospital"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="grid gap-6 lg:grid-cols-12 lg:items-center"
            >
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-bone">
                  <Building2 className="h-3.5 w-3.5 text-blood" />
                  Verified Hospitals Only
                </div>
                <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-bone">
                  Only verified hospitals can post blood requests.
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-mute">
                  Every hospital is checked with official medical licenses and verified location before posting blood requests.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-bone">
                      Verified Location
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Requests only originate from verified hospital locations.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-bone">
                      No Fake Requests
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Strict rules prevent spam and false alarms.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative mx-auto max-w-sm rounded-xl border border-line bg-surface p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-line-soft pb-2.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-blood">
                      Facility Verification
                    </span>
                    <span className="rounded bg-raised px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-bone">
                      Verified
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-bone">
                        <Building2 className="h-4 w-4 text-blood" />
                      </div>
                      <div>
                        <p className="font-medium text-bone">Services Hospital</p>
                        <p className="text-[11px] text-mute">Jail Road, Lahore</p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-line-soft bg-ink/60 p-2.5 font-mono text-[11px] space-y-1">
                      <div className="flex justify-between">
                        <span className="text-faint">License:</span>
                        <span className="text-bone">PHC-REG-2024</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-faint">Blood Bank:</span>
                        <span className="text-bone font-medium">Active 24/7</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'privacy' && (
            <motion.div
              key="privacy"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="grid gap-6 lg:grid-cols-12 lg:items-center"
            >
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-bone">
                  <Lock className="h-3.5 w-3.5 text-blood" />
                  Donor Privacy Protection
                </div>
                <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-bone">
                  Your phone number stays private until you accept.
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-mute">
                  No public phone numbers, no unwanted calls. Your phone number is only shared when you choose to accept a blood request.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-bone">
                      Private Location
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Your exact home address is never shown publicly.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-bone">
                      90-Day Rest Period
                    </p>
                    <p className="mt-1 text-xs text-mute">
                      Automatic rest period keeps you safe after donating.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative mx-auto max-w-sm rounded-xl border border-line bg-surface p-4 shadow-xl font-mono text-xs space-y-2">
                  <div className="flex items-center justify-between rounded-lg bg-ink/60 p-2.5">
                    <span className="text-mute">Public Phone Listing</span>
                    <span className="font-semibold text-blood">BLOCKED</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-ink/60 p-2.5">
                    <span className="text-mute">Your Permission Required</span>
                    <span className="font-semibold text-bone">ALWAYS</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-ink/60 p-2.5">
                    <span className="text-mute">Rest Period</span>
                    <span className="font-semibold text-bone">90 DAYS</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
