import NewRequestAlert from "../components/NewRequestAlert";
import styles from "./AdminHomePage.module.css";

export default function HomePage() {
  return (
    <div>
      <h1 className={styles.brand}>Welcome, Administrator</h1>

    <section><NewRequestAlert /></section>
    
</div>
  );
}
