import EcosystemShell from "../../components/ecosystem/EcosystemShell";
import StudioWallet from "../../components/ecosystem/StudioWallet";
import styles from "../../components/ecosystem/MyStudio.module.css";
import {Suspense} from "react";
export default function WalletPage(){return <EcosystemShell personal><main className={styles.page}><header className={styles.hero}><div><h1>My wallet</h1><p>Your personal payment records and credits.</p></div></header><Suspense fallback={<p role="status">Loading your wallet…</p>}><StudioWallet full/></Suspense></main></EcosystemShell>;}
