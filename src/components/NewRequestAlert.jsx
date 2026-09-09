import styles from './NewRequestAlert.module.css';

export default function NewRequestAlert() {
    return (
        <div className={styles.card}>
            <div className={styles.cardBody}>
                <h5 className={styles.cardTitle}>Pending User Requests</h5>
                <p className={styles.cardText}>3 New User Account Requests</p>
                <a href="/admin/requests" className={styles.btn + ' ' + styles.btnPrimary}>View Requests</a>
            </div>
        </div>
    );
}