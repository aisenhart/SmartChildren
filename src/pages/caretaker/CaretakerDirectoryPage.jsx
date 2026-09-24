import { useMemo, useState } from "react";
import styles from "../users/Users.module.css";

function caretakerName(caretaker) {
  return [caretaker.firstName, caretaker.lastName].filter(Boolean).join(" ") || "Unnamed caretaker";
}

function sameCaretaker(left, right) {
  if (!left || !right) return false;
  if (left.id && right.id && left.id === right.id) return true;
  if (left.email && right.email && left.email.toLowerCase() === right.email.toLowerCase()) return true;
  return Boolean(left.firstName && left.lastName && right.firstName && right.lastName &&
    left.firstName.toLowerCase() === right.firstName.toLowerCase() &&
    left.lastName.toLowerCase() === right.lastName.toLowerCase());
}

export default function CaretakerDirectoryPage({ children = [], currentCaretaker }) {
  const [search, setSearch] = useState("");
  const [selectedCaretaker, setSelectedCaretaker] = useState(null);
  const query = search.trim().toLowerCase();
  const caretakers = useMemo(() => {
    const byIdentity = new Map();

    children.filter((child) => {
      if (child.isArchived) return false;
      const relatedCaretakers = [child.primaryCaretaker, ...(child.additionalCaretakers || [])];
      return relatedCaretakers.some((caretaker) => sameCaretaker(caretaker, currentCaretaker));
    }).forEach((child) => {
      const related = [
        { ...child.primaryCaretaker, relationship: "Primary Caretaker" },
        ...(child.additionalCaretakers || []).map((caretaker) => ({ ...caretaker, relationship: "Caretaker" })),
      ].filter((caretaker) => !sameCaretaker(caretaker, currentCaretaker));

      related.forEach((caretaker) => {
        const key = caretaker.id || caretaker.email?.toLowerCase() || `${caretaker.firstName}-${caretaker.lastName}`.toLowerCase();
        if (!byIdentity.has(key)) byIdentity.set(key, { ...caretaker, children: [] });
        const entry = byIdentity.get(key);
        if (!entry.children.some((item) => item.childId === child.childId)) {
          entry.children.push({ childId: child.childId, name: `${child.firstName} ${child.lastName}`.trim() });
        }
      });
    });

    return [...byIdentity.values()]
      .filter((caretaker) => !query || caretakerName(caretaker).toLowerCase().includes(query) || caretaker.email?.toLowerCase().includes(query));
  }, [children, currentCaretaker, query]);

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Caretaker Directory</h1>
      <p className={styles.description}>View caretaker profiles connected to the same children.</p>
      <label>
        <input type="search" className={styles.searchInput} placeholder="Search by caretaker name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <p className={styles.usersFound} role="status">{caretakers.length} caretakers found</p>
      {caretakers.length === 0 ? <p>No matching caretakers.</p> : (
        <div className={styles.panel}>
          <table className={styles.table} aria-label="Caretaker directory">
            <thead><tr><th>Name</th><th>Relationship</th><th>Email</th><th>Phone</th><th>Profile</th></tr></thead>
            <tbody>{caretakers.map((caretaker) => <tr key={caretaker.email || caretakerName(caretaker)}>
              <td>{caretakerName(caretaker)}</td><td>{caretaker.relationship || "Caretaker"}</td><td>{caretaker.email || "—"}</td><td>{caretaker.phone || "—"}</td>
              <td><button type="button" onClick={() => setSelectedCaretaker(caretaker)}>View</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      {selectedCaretaker && <div className={styles.modalOverlay} role="presentation" onClick={() => setSelectedCaretaker(null)}>
        <section className={styles.profileModal} role="dialog" aria-modal="true" aria-labelledby="caretaker-profile-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className={styles.modalClose} aria-label="Close caretaker profile" onClick={() => setSelectedCaretaker(null)}>×</button>
          <p className={styles.profileSub}>Caretaker Profile</p>
          <h2 id="caretaker-profile-title">{caretakerName(selectedCaretaker)}</h2>
          <dl className={styles.details}><dt>Relationship</dt><dd>{selectedCaretaker.relationship || "Caretaker"}</dd><dt>Email</dt><dd>{selectedCaretaker.email || "—"}</dd><dt>Phone</dt><dd>{selectedCaretaker.phone || "—"}</dd><dt>Mailing address</dt><dd>{selectedCaretaker.mailingAddress || "—"}</dd><dt>Connected children</dt><dd>{selectedCaretaker.children.map((child) => child.name).join(", ") || "—"}</dd></dl>
        </section>
      </div>}
    </div>
  );
}
