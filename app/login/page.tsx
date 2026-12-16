import styles from "./page.module.css";

export default function LoginPage() {
  return (
    <main className={styles.loginPage}>
      <div className={styles.loginCard}>
        <h1 className={styles.loginTitle}>Their New Leash Dog Shelter</h1>
        <p className={styles.loginSubtitle}>
          Offline review copy. Sign-in is disabled. Do not enter or share
          personal or institutional credentials.
        </p>
      </div>
    </main>
  );
}
