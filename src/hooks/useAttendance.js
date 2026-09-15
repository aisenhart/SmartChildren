import { useEffect, useState } from "react";
import { sampleChildren } from "../data/sampleChildren";
import { attendanceStorageKey, readAttendance, recordVisit } from "../helpers/attendance";

function loadAttendance() {
  try {
    return { children: readAttendance(localStorage, sampleChildren), storageError: "" };
  } catch {
    return {
      children: sampleChildren,
      storageError: "Saved attendance could not be opened. Your existing data has not been changed. Restore access to your saved data, then retry loading.",
    };
  }
}

export default function useAttendance() {
  const [attendance, setAttendance] = useState(loadAttendance);

  function reloadAttendance() {
    setAttendance(loadAttendance());
  }

  useEffect(() => {
    function refreshFromAnotherTab(event) {
      if (event.key === attendanceStorageKey || event.key === null) reloadAttendance();
    }
    window.addEventListener("storage", refreshFromAnotherTab);
    return () => window.removeEventListener("storage", refreshFromAnotherTab);
  }, []);

  function recordAttendance(input) {
    const current = loadAttendance();
    setAttendance(current);
    if (current.storageError) throw new Error(current.storageError);

    const updatedChildren = recordVisit(current.children, input);
    const records = updatedChildren.map((child) => ({
      firstName: child.firstName,
      lastName: child.lastName,
      dob: child.dob,
      attendanceRecords: child.attendanceRecords,
    }));

    try {
      localStorage.setItem(attendanceStorageKey, JSON.stringify(records));
    } catch {
      throw new Error("Attendance could not be saved. Check that browser storage is available, then try again. Nothing was recorded.");
    }


    setAttendance({ children: updatedChildren, storageError: "" });
  }

  return { ...attendance, recordAttendance, reloadAttendance };
}
