import type { Metadata } from "next"
import { GlobalControls } from "@/components/admin/settings/global-controls"
import { ProfileForm } from "@/components/admin/settings/profile-form"
import { ScheduleCard } from "@/components/admin/settings/schedule-card"
import { WorkingDayCard } from "@/components/admin/settings/working-day-card"
import { Card, PageHeader, Pill } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { getCitySchedules, getGatewayStatus, getWorkingDay } from "@/lib/speedfest/admin/settings"
import { CARS, CITIES } from "@/lib/speedfest/catalog"
import { getCityStates, getConfig } from "@/lib/speedfest/config"
import { bulkAudienceCounts } from "@/lib/speedfest/emails/automations"

export const metadata: Metadata = { title: "Settings" }

export default async function SettingsPage() {
  const admin = await requireAdmin("/admin/settings")
  const [cfg, states, schedules, workingDay, gateway, members] = await Promise.all([
    getConfig(),
    getCityStates(),
    getCitySchedules(),
    getWorkingDay(),
    getGatewayStatus(),
    bulkAudienceCounts(),
  ])
  const cities = [...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ id: c.id, name: c.name }))
  const cars = CARS.map((c) => ({ id: c.id, name: c.name }))

  return (
    <>
      <PageHeader title="Settings" lead="Global controls, the event schedule and drive locations, payment status and your admin profile." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <GlobalControls
          cities={cities}
          cars={cars}
          initial={{
            bookingsPaused: cfg.bookingsPaused,
            giftingEnabled: cfg.giftingEnabled,
            spotAlertsEnabled: cfg.spotAlertsEnabled,
            entriesPerCar: cfg.entriesPerCar,
            bufferPerCar: cfg.bufferPerCar,
            paidSeatsPerCar: cfg.paidSeatsPerCar,
            daysToFill: cfg.daysToFill,
            pricePerCar: cfg.pricePerCar,
            discountPercent: cfg.discountPercent,
            preRegPerCar: cfg.preRegPerCar,
            secondPercent: cfg.secondPercent,
            comboDiscountPercent: cfg.comboDiscountPercent,
            cities: CITIES.map((c) => ({ id: c.id, ...states[c.id] })),
          }}
        />
        <div className="flex flex-col gap-6">
          <ScheduleCard
            cities={CITIES.map((c) => ({ id: c.id, name: c.name }))}
            schedules={schedules}
            workingDay={workingDay}
            paidSeatsPerCar={cfg.paidSeatsPerCar}
            drivers={members.all}
          />
          <WorkingDayCard initial={workingDay} carCount={CARS.length} />
          <Card
            title="Payment gateway"
            lead="Where the pre-registration and second payments are collected."
            aside={<Pill tone={gateway.keysSet && !gateway.simulation ? "accent" : "outline"}>{gateway.keysSet ? (gateway.simulation ? "Simulation" : gateway.live ? "Live" : "Test mode") : "No keys yet"}</Pill>}
          >
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Row label="Provider">{gateway.provider}</Row>
              <Row label="Mode">
                {gateway.simulation
                  ? "Simulation: payments are not real and no money moves"
                  : gateway.live
                    ? "Live: real payments"
                    : "Test mode: Razorpay test keys, no money moves"}
              </Row>
              <Row label="Key ID">{gateway.keyIdHint || "Not set"}</Row>
              <Row label="Emails">{gateway.emailSimulation ? "Simulation: emails are not sent" : gateway.smtpSet ? "Sent through MSG91" : "SMTP not set"}</Row>
            </dl>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Speedfest uses the same Razorpay account and email settings as book.turboridesupercars.com. Change keys, live mode or email there,
              under Admin, Settings. Refunds are made in the Razorpay dashboard, then marked on the booking here.
            </p>
          </Card>
          <ProfileForm
            initial={{
              name: admin.name,
              email: admin.email,
              mobile: admin.mobile ?? "",
              notifyOnBooking: admin.notifyOnBooking,
              dailySummary: admin.dailySummary,
            }}
          />
        </div>
      </div>
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}
