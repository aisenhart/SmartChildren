import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ChildrenProfilePage from "../children/ChildrenProfilePage";

export default function CaretakerChildProfilePage({
  getChild,
  localChildren = [],
  requestChildRemoval,
  requests,
  users,
  payChildPaymentRecord,
  addChildCaretaker,
  removeChildCaretaker,
}) {
  const { firstName, lastName } = useParams();
  const [child, setChild] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    getChild(firstName, lastName)
      .then((result) => {
        if (active) {
          const localChild = localChildren.find((item) =>
            item.firstName === result.firstName && item.lastName === result.lastName);
          setChild({
            ...localChild,
            ...result,
            childId: localChild?.childId || result.childId,
            paymentInfo: localChild?.paymentInfo || result.paymentInfo,
            attendanceRecords: localChild?.attendanceRecords || result.attendanceRecords,
          });
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load this child.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [firstName, lastName, getChild, localChildren]);

  if (isLoading) return <p role="status">Loading child profile...</p>;
  if (error || !child) {
    return (
      <section role="alert">
        <p>{error || "Child not found."}</p>
        <Link to="/caretaker/children">Back to My Children</Link>
      </section>
    );
  }

  return (
    <ChildrenProfilePage
      children={[child]}
      users={users}
      requests={requests}
      requestChildRemoval={(request) => requestChildRemoval(
        request.firstName,
        request.lastName,
      )}
      payChildPaymentRecord={payChildPaymentRecord}
      addChildCaretaker={addChildCaretaker}
      removeChildCaretaker={removeChildCaretaker}
      basePath="/caretaker/children"
    />
  );
}
