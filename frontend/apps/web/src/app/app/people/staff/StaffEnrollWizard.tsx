"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, IdCard, PhoneCall, ShieldCheck, UserPlus, Wallet } from "lucide-react";
import { Button, Card, CardHead } from "@mandela/ui";
import { createStaffAction, type StaffEnrolInput } from "@/lib/api";
import { notifyToast } from "@/components/ToastHost";

const ROLES = [
  { value: "teacher", label: "Teacher" },
  { value: "bursar", label: "Bursar" },
  { value: "principal", label: "Principal" },
  { value: "admin", label: "Admin" },
  { value: "counter", label: "Counter" },
  { value: "driver", label: "Driver" },
] as const;

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 outline-none focus:border-ink-950";
const LABEL_CLS = "mb-1 block text-[12px] font-semibold text-ink-700";

function kePhone(raw: string): boolean {
  const d = raw.replace(/[^\d]/g, "");
  return /^(?:254|0)?[17]\d{8}$/.test(d);
}

type Form = {
  fullName: string;
  email: string;
  phone: string;
  role: string;
  gender: "" | "M" | "F";
  dateOfBirth: string;
  nationalId: string;
  tscNo: string;
  county: string;
  postalAddress: string;
  employmentType: "" | "tsc" | "bom" | "term" | "intern";
  dateJoined: string;
  designation: string;
  department: string;
  classes: string;
  population: "" | "bom" | "term";
  basicSalary: string;
  kraPin: string;
  nssfNo: string;
  shifNo: string;
  bankName: string;
  bankBranch: string;
  bankAccountName: string;
  bankAccountNo: string;
  nextOfKinName: string;
  nextOfKinRelationship: string;
  nextOfKinPhone: string;
  bloodGroup: string;
  allergies: string;
  chronicConditions: string;
  medicalNotes: string;
};

const EMPTY: Form = {
  fullName: "",
  email: "",
  phone: "",
  role: "teacher",
  gender: "",
  dateOfBirth: "",
  nationalId: "",
  tscNo: "",
  county: "",
  postalAddress: "",
  employmentType: "bom",
  dateJoined: "",
  designation: "",
  department: "",
  classes: "",
  population: "bom",
  basicSalary: "",
  kraPin: "",
  nssfNo: "",
  shifNo: "",
  bankName: "",
  bankBranch: "",
  bankAccountName: "",
  bankAccountNo: "",
  nextOfKinName: "",
  nextOfKinRelationship: "",
  nextOfKinPhone: "",
  bloodGroup: "",
  allergies: "",
  chronicConditions: "",
  medicalNotes: "",
};

const STEPS = [
  { n: 1, label: "1. Person & contact", icon: <IdCard size={13} /> },
  { n: 2, label: "2. Employment", icon: <ShieldCheck size={13} /> },
  { n: 3, label: "3. Payroll & statutory", icon: <Wallet size={13} /> },
  { n: 4, label: "4. Emergency & health", icon: <PhoneCall size={13} /> },
] as const;

/**
 * One staff enrolment form. Collects the person, the job, the payroll and
 * statutory numbers, the bank destination and the emergency/health notes in
 * four steps, then writes the staff row (and a payroll contract for BOM or
 * term staff) in one audited action.
 */
export function StaffEnrollWizard({
  classCodes,
  onClose,
  onSaved,
}: {
  classCodes: { code: string; name: string }[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState<Form>(EMPTY);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setF((prev) => ({ ...prev, [key]: value }));
  }

  function validateStep1(): string | null {
    if (f.fullName.trim().length < 3) return "Full name is required (3+ letters).";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return "School email must look like name@school.";
    if (f.phone.trim() && !kePhone(f.phone)) return "Phone must be a Kenyan number (07…, 01… or +2547…).";
    return null;
  }

  function validateStep3(): string | null {
    if (f.basicSalary.trim()) {
      const n = Number(f.basicSalary.replace(/[^\d.]/g, ""));
      if (!Number.isFinite(n) || n < 0) return "Basic salary must be a number, or leave it blank.";
    }
    if (f.population && !f.basicSalary.trim()) return "Enter the monthly basic salary, or set the payroll population to None.";
    return null;
  }

  function validateStep4(): string | null {
    if (
      (f.nextOfKinName.trim() && !f.nextOfKinPhone.trim()) ||
      (!f.nextOfKinName.trim() && f.nextOfKinPhone.trim())
    ) {
      return "Next of kin needs both a name and a phone number, or leave both blank.";
    }
    if (f.nextOfKinPhone.trim() && !kePhone(f.nextOfKinPhone)) {
      return "Next of kin phone must be a Kenyan number.";
    }
    return null;
  }

  function save() {
    setErr(null);
    const e1 = validateStep1();
    if (e1) {
      setStep(1);
      return setErr(e1);
    }
    const e3 = validateStep3();
    if (e3) {
      setStep(3);
      return setErr(e3);
    }
    const e4 = validateStep4();
    if (e4) {
      return setErr(e4);
    }

    const basic = f.basicSalary.trim() ? Math.round(Number(f.basicSalary.replace(/[^\d.]/g, "")) * 100) : null;
    const payload: StaffEnrolInput = {
      fullName: f.fullName.trim(),
      email: f.email.trim(),
      phone: f.phone.trim() || undefined,
      role: f.role,
      classes: f.classes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      gender: f.gender || null,
      dateOfBirth: f.dateOfBirth || null,
      nationalId: f.nationalId.trim() || null,
      tscNo: f.tscNo.trim() || null,
      county: f.county.trim() || null,
      postalAddress: f.postalAddress.trim() || null,
      employmentType: f.employmentType || null,
      dateJoined: f.dateJoined || null,
      designation: f.designation.trim() || null,
      department: f.department.trim() || null,
      population: f.population || null,
      basicSalaryCents: f.population ? basic : null,
      kraPin: f.kraPin.trim() || null,
      nssfNo: f.nssfNo.trim() || null,
      shifNo: f.shifNo.trim() || null,
      bankName: f.bankName.trim() || null,
      bankBranch: f.bankBranch.trim() || null,
      bankAccountName: f.bankAccountName.trim() || null,
      bankAccountNo: f.bankAccountNo.trim() || null,
      nextOfKinName: f.nextOfKinName.trim() || null,
      nextOfKinRelationship: f.nextOfKinRelationship.trim() || null,
      nextOfKinPhone: f.nextOfKinPhone.trim() || null,
      bloodGroup: f.bloodGroup.trim() || null,
      allergies: f.allergies.trim() || null,
      chronicConditions: f.chronicConditions.trim() || null,
      medicalNotes: f.medicalNotes.trim() || null,
    };

    start(async () => {
      const res = await createStaffAction(payload);
      if (!res.ok) {
        setErr(res.error ?? "Could not add staff.");
        return;
      }
      const payroll = f.population && basic !== null ? " · payroll contract opened" : "";
      onSaved(`${f.fullName.trim()} added to the register${payroll}.`);
    });
  }

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Enrol a staff member"
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[680px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Staff enrolment · Step {step} of 4</p>
            <p className="font-display text-xl font-bold text-ink-950">Add &amp; enrol staff</p>
            <p className="text-[12px] text-muted">
              One form for the person, the job, the payslip and the emergency file. Writes the Staff Register,
              Payroll, and the class assignments in one audited save.
            </p>
          </div>
          <Button className="min-h-[36px] sm:min-h-[32px]" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-[12px] border border-border bg-paper-50 p-1 sm:grid-cols-4">
          {STEPS.map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                if (s.n > 1) {
                  const e1 = validateStep1();
                  if (e1) {
                    setStep(1);
                    return setErr(e1);
                  }
                }
                setErr(null);
                setStep(s.n);
              }}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[9px] px-2 text-[11.5px] font-semibold transition-colors ${
                step === s.n ? "bg-pine-700 text-white" : "text-ink-600 hover:bg-surface"
              }`}
            >
              {s.icon}
              <span className="truncate">{s.label}</span>
            </button>
          ))}
        </div>

        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) {
              const e1 = validateStep1();
              if (e1) return setErr(e1);
              setErr(null);
              return setStep(2);
            }
            if (step === 2) return setStep(3);
            if (step === 3) {
              const e3 = validateStep3();
              if (e3) return setErr(e3);
              setErr(null);
              return setStep(4);
            }
            save();
          }}
          noValidate
        >
          {step === 1 ? (
            <>
              <div>
                <label className={LABEL_CLS} htmlFor="sf-name">
                  Full name *
                </label>
                <input id="sf-name" value={f.fullName} onChange={(e) => set("fullName", e.target.value)} className={INPUT_CLS} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-email">
                    School email * <span className="font-normal text-muted">(sign-in)</span>
                  </label>
                  <input
                    id="sf-email"
                    type="email"
                    value={f.email}
                    onChange={(e) => set("email", e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-phone">
                    Phone
                  </label>
                  <input
                    id="sf-phone"
                    type="tel"
                    value={f.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="0712 345 678"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-role">
                    Role
                  </label>
                  <select id="sf-role" value={f.role} onChange={(e) => set("role", e.target.value)} className={INPUT_CLS}>
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-gender">
                    Gender
                  </label>
                  <select
                    id="sf-gender"
                    value={f.gender}
                    onChange={(e) => set("gender", e.target.value as Form["gender"])}
                    className={INPUT_CLS}
                  >
                    <option value="">Not set</option>
                    <option value="F">Female</option>
                    <option value="M">Male</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-dob">
                    Date of birth
                  </label>
                  <input
                    id="sf-dob"
                    type="date"
                    value={f.dateOfBirth}
                    onChange={(e) => set("dateOfBirth", e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-nid">
                    National ID / passport
                  </label>
                  <input
                    id="sf-nid"
                    value={f.nationalId}
                    onChange={(e) => set("nationalId", e.target.value)}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-county">
                    Town / county
                  </label>
                  <input
                    id="sf-county"
                    value={f.county}
                    onChange={(e) => set("county", e.target.value)}
                    placeholder="e.g. Nairobi"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS} htmlFor="sf-postal">
                  Postal address <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="sf-postal"
                  value={f.postalAddress}
                  onChange={(e) => set("postalAddress", e.target.value)}
                  placeholder="e.g. P.O. Box 1234-00100"
                  className={INPUT_CLS}
                />
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Employment terms</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-emptype">
                      Employed by
                    </label>
                    <select
                      id="sf-emptype"
                      value={f.employmentType}
                      onChange={(e) => set("employmentType", e.target.value as Form["employmentType"])}
                      className={INPUT_CLS}
                    >
                      <option value="tsc">TSC (state-paid)</option>
                      <option value="bom">Board of Management</option>
                      <option value="term">Term contract</option>
                      <option value="intern">Intern</option>
                      <option value="">Not set</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-joined">
                      Date joined
                    </label>
                    <input
                      id="sf-joined"
                      type="date"
                      value={f.dateJoined}
                      onChange={(e) => set("dateJoined", e.target.value)}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-desig">
                      Designation
                    </label>
                    <input
                      id="sf-desig"
                      value={f.designation}
                      onChange={(e) => set("designation", e.target.value)}
                      placeholder="e.g. Class teacher"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-dept">
                      Department
                    </label>
                    <input
                      id="sf-dept"
                      value={f.department}
                      onChange={(e) => set("department", e.target.value)}
                      placeholder="e.g. Mathematics"
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-tsc">
                    TSC number <span className="font-normal text-muted">(teachers)</span>
                  </label>
                  <input
                    id="sf-tsc"
                    value={f.tscNo}
                    onChange={(e) => set("tscNo", e.target.value)}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-classes">
                    Classes taught <span className="font-normal text-muted">(comma-separated)</span>
                  </label>
                  <input
                    id="sf-classes"
                    value={f.classes}
                    onChange={(e) => set("classes", e.target.value)}
                    placeholder={classCodes.map((c) => c.code).join(", ") || "e.g. G7B"}
                    className={INPUT_CLS}
                  />
                  <p className="mt-1 text-[11.5px] text-muted">
                    Drives attendance, timetable and section assignment for this staff member.
                  </p>
                </div>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Payroll</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-pop">
                      Payroll population
                    </label>
                    <select
                      id="sf-pop"
                      value={f.population}
                      onChange={(e) => set("population", e.target.value as Form["population"])}
                      className={INPUT_CLS}
                    >
                      <option value="bom">BOM — monthly</option>
                      <option value="term">Term contract — termly</option>
                      <option value="">None (TSC or unpaid)</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-salary">
                      Basic salary (Ksh / month)
                    </label>
                    <input
                      id="sf-salary"
                      inputMode="decimal"
                      value={f.basicSalary}
                      onChange={(e) => set("basicSalary", e.target.value)}
                      placeholder="e.g. 35000"
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-kra">
                    KRA PIN
                  </label>
                  <input
                    id="sf-kra"
                    value={f.kraPin}
                    onChange={(e) => set("kraPin", e.target.value.toUpperCase())}
                    placeholder="A123456789Z"
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-nssf">
                    NSSF number
                  </label>
                  <input
                    id="sf-nssf"
                    value={f.nssfNo}
                    onChange={(e) => set("nssfNo", e.target.value)}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-shif">
                    SHIF / NHIF number
                  </label>
                  <input
                    id="sf-shif"
                    value={f.shifNo}
                    onChange={(e) => set("shifNo", e.target.value)}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
              </div>

              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Bank for net pay</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-bank">
                      Bank
                    </label>
                    <input
                      id="sf-bank"
                      value={f.bankName}
                      onChange={(e) => set("bankName", e.target.value)}
                      placeholder="e.g. Equity"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-branch">
                      Branch
                    </label>
                    <input
                      id="sf-branch"
                      value={f.bankBranch}
                      onChange={(e) => set("bankBranch", e.target.value)}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-accname">
                      Account name
                    </label>
                    <input
                      id="sf-accname"
                      value={f.bankAccountName}
                      onChange={(e) => set("bankAccountName", e.target.value)}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-accno">
                      Account number
                    </label>
                    <input
                      id="sf-accno"
                      value={f.bankAccountNo}
                      onChange={(e) => set("bankAccountNo", e.target.value)}
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>
                </div>
                <p className="text-[11.5px] text-muted">
                  {f.bankAccountNo.trim()
                    ? "This staff member will appear on the payroll bank listing."
                    : "No account number means the staff member stays off the bank listing."}
                </p>
              </div>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Next of kin / emergency contact</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-nok">
                      Full name
                    </label>
                    <input
                      id="sf-nok"
                      value={f.nextOfKinName}
                      onChange={(e) => set("nextOfKinName", e.target.value)}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-nokrel">
                      Relationship
                    </label>
                    <input
                      id="sf-nokrel"
                      value={f.nextOfKinRelationship}
                      onChange={(e) => set("nextOfKinRelationship", e.target.value)}
                      placeholder="e.g. Spouse"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS} htmlFor="sf-nokphone">
                      Phone
                    </label>
                    <input
                      id="sf-nokphone"
                      type="tel"
                      value={f.nextOfKinPhone}
                      onChange={(e) => set("nextOfKinPhone", e.target.value)}
                      placeholder="07…"
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-blood">
                    Blood group
                  </label>
                  <input
                    id="sf-blood"
                    value={f.bloodGroup}
                    onChange={(e) => set("bloodGroup", e.target.value)}
                    placeholder="e.g. O+"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-allergy">
                    Known allergies
                  </label>
                  <input
                    id="sf-allergy"
                    value={f.allergies}
                    onChange={(e) => set("allergies", e.target.value)}
                    placeholder="Leave blank if none"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="sf-chronic">
                    Chronic condition
                  </label>
                  <input
                    id="sf-chronic"
                    value={f.chronicConditions}
                    onChange={(e) => set("chronicConditions", e.target.value)}
                    placeholder="e.g. Asthma"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS} htmlFor="sf-med">
                  Medical note <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="sf-med"
                  value={f.medicalNotes}
                  onChange={(e) => set("medicalNotes", e.target.value)}
                  placeholder="Clinic instruction, GP 69 note, or declared condition"
                  className={INPUT_CLS}
                />
              </div>

              <div className="rounded-[12px] border border-border bg-paper-50 p-3 text-[12.5px] text-ink-700">
                <p className="font-semibold text-ink-950">Ready to enrol</p>
                <p className="mt-1">
                  <strong>{f.fullName.trim() || "—"}</strong> · {f.role}
                  {f.employmentType ? ` · ${f.employmentType.toUpperCase()}` : ""}
                  {f.classes.trim() ? ` · classes ${f.classes.trim()}` : ""}
                </p>
                <p className="mt-0.5 text-muted">
                  {f.population && f.basicSalary.trim()
                    ? `Payroll contract: ${f.population.toUpperCase()} · Ksh ${f.basicSalary.trim()} per month`
                    : "No payroll contract will be opened"}
                  {f.kraPin.trim() ? ` · KRA ${f.kraPin.trim()}` : " · KRA PIN missing"}
                </p>
              </div>
            </>
          ) : null}

          {err ? (
            <p className="text-[12.5px] font-semibold text-danger" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div>
              {step > 1 ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-[38px]"
                  onClick={() => {
                    setErr(null);
                    setStep((s) => (s === 4 ? 3 : s === 3 ? 2 : 1));
                  }}
                >
                  <ChevronLeft size={14} className="mr-1" />
                  Back
                </Button>
              ) : (
                <Button type="button" variant="ghost" className="min-h-[38px]" onClick={onClose}>
                  Cancel
                </Button>
              )}
            </div>
            <div>
              {step < 4 ? (
                <Button type="submit" variant="primary" className="min-h-[38px]">
                  Next
                  <ChevronRight size={14} className="ml-1" />
                </Button>
              ) : (
                <Button type="submit" variant="primary" className="min-h-[38px]" disabled={pending}>
                  {pending ? "Enrolling…" : "Save & enrol staff"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Card that opens the staff enrolment wizard, like the admissions walk-in card. */
export function StaffEnrollCard({ classCodes }: { classCodes: { code: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<string | null>(null);

  return (
    <Card id="new-staff-form" className="scroll-mt-6 self-start">
      <CardHead
        title="Enrol a staff member"
        sub="One form — personal, employment, payroll and statutory, emergency and health."
        action={
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
            onClick={() => setOpen(true)}
          >
            <UserPlus size={14} className="mr-1.5" />
            Open enrolment form
          </Button>
        }
      />
      <ol className="grid gap-2 text-[12.5px] text-ink-700">
        {[
          "Step 1 — Person and contact: names, email, phone, national ID, address.",
          "Step 2 — Employment: TSC or board terms, date joined, designation, classes.",
          "Step 3 — Payroll and statutory: salary, KRA PIN, NSSF, SHIF, bank account.",
          "Step 4 — Emergency and health: next of kin, blood group, allergies, notes.",
        ].map((line) => (
          <li key={line} className="rounded-[10px] border border-border bg-paper-50 px-3 py-2">
            {line}
          </li>
        ))}
      </ol>
      {last ? (
        <p className="mt-3 text-[12.5px] font-semibold text-ok" role="status">
          {last}
        </p>
      ) : null}
      {open ? (
        <StaffEnrollWizard
          classCodes={classCodes}
          onClose={() => setOpen(false)}
          onSaved={(text) => {
            notifyToast({ tone: "ok", title: "Staff member enrolled", body: text });
            setLast(text);
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}
