import RequestTable from "../components/RequestTable";
import styles from "./RequestsPage.module.css";

export default function RequestsPage() {
  return (
    <div className="page">
        <section>
            <h1 className={styles.pageTitle}>Requests</h1>
        </section>

        <div>
            <RequestTable />
        </div>
    </div>
    
  );
}