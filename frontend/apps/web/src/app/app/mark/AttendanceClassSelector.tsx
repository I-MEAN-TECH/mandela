"use client";

import { useState } from "react";
import Link from "next/link";
import { attendanceClassHref } from "./attendanceNavigation";

interface AttendanceClassSelectorProps {
  classes: { id: number; name: string }[];
  selectedId: number;
}

export function AttendanceClassSelector({ classes, selectedId }: AttendanceClassSelectorProps) {
  const [classId, setClassId] = useState(String(selectedId));

  return (
    <div className="flex flex-col gap-s3 sm:flex-row sm:items-end">
      <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-semibold" htmlFor="attendance-class">
        Class
        <select
          id="attendance-class"
          name="classId"
          value={classId}
          onChange={(event) => setClassId(event.target.value)}
          className="min-h-12 w-full rounded border border-border bg-surface px-s3 text-base font-normal text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {classes.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </label>
      <Link
        href={attendanceClassHref(classId)}
        prefetch={false}
        className="inline-flex min-h-14 items-center justify-center whitespace-nowrap rounded-sm border border-border bg-surface px-s6 text-md font-medium text-text shadow-1 transition-colors hover:bg-paper-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
      >
        Open class
      </Link>
    </div>
  );
}
