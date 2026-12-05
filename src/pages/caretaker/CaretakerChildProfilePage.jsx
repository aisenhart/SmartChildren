import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ChildrenProfilePage from "../children/ChildrenProfilePage";

export default function CaretakerChildProfilePage({
  getChild,
  requestChildRemoval,
  addAuthorizedCaretaker,
  removeAuthorizedCaretaker,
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
          setChild(result);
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
  }, [firstName, lastName, getChild]);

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
      requestChildRemoval={(request) => requestChildRemoval(
        request.firstName,
        request.lastName,
      )}
      addChildCaretaker={async (_childId, caretaker) => {
        setChild(await addAuthorizedCaretaker(firstName, lastName, caretaker));
      }}
      removeChildCaretaker={async (_childId, caretaker) => {
        setChild(await removeAuthorizedCaretaker(firstName, lastName, caretaker));
      }}
      basePath="/caretaker/children"
    />
  );
}
