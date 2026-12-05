import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import ChildrenProfilePage from "../children/ChildrenProfilePage";
import { apiRequest } from "../../helpers/api";

export default function StaffChildProfile({ children }) {
  const { firstName, lastName } = useParams();
  const child = children.find((item) => item.firstName === firstName && item.lastName === lastName);
  const [history, setHistory] = useState(null);

  const [reload, setReload] = useState(0);
  const found = Boolean(child);
  const path = `/api/staff/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/attendance`;
  useEffect(() => {
    if (!found) return;
    let active = true;
    apiRequest(path)
      .then((visits) => { if (active) setHistory({ path, reload, visits }); })
      .catch((error) => { if (active) setHistory({ path, reload, error: error.message }); });
    return () => { active = false; };
  }, [found, path, reload]);

  if (!child) return <ChildrenProfilePage children={[]} />;
  const current = history?.path === path && history.reload === reload ? history : null;
  return <ChildrenProfilePage children={[{ ...child, attendanceRecords: current?.visits || [] }]}
    attendanceLoading={!current} attendanceError={current?.error}
    onRetryAttendance={() => setReload((value) => value + 1)} />;
}
