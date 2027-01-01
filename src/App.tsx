import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight, ArrowUpRightFromSquare, BadgeCheck, Box, ChevronRight,
  CircleHelp, Clock3, Cpu, ExternalLink, FileCheck2, Fingerprint, Globe2,
  Leaf, Plus, RefreshCw, Search, ShieldCheck, Smartphone, Wallet, Wrench
} from "lucide-react";
import "./App.css";

const CONTRACT_ID = "CBAJKUFINXCFRMAOLGA73SU3RTJCVEWLLWS4YYYXGMSM2NKCIVAIVZWA";
const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
const RPC_URL = "https://soroban-testnet.stellar.org";
const EXPLORER_URL = `https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`;
const DEMO_PRODUCT_ID = "RELOOP-DEMO-001";
const READ_ACCOUNT = "GBN46JMIEW7LYL577YGM64MKIV475LNJ3TKWCLBT25VWOEWUMTRF7T67";
const TECHNICIAN_ACCOUNT = "GBYYCHBXFPCWUX6UQ2EU6KLJXZMJMBTRNV5VM52LUQKUXBYZEQS4VGNR";
const ISSUER_ACCOUNT = "GAUKPJ3H5Z7NALHA4OJINEVHPWTSL62XQSSUHMY5FHEDJTMPN72FKIL2";
const PRODUCT_ID_MAX_LENGTH = 80;
const PRODUCT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

let stellarReadPromise: Promise<typeof import("./stellar-read")> | undefined;
let stellarWritePromise: Promise<typeof import("./stellar-write")> | undefined;
function loadStellarReadSdk() {
  stellarReadPromise ??= import("./stellar-read");
  return stellarReadPromise;
}
function loadStellarWriteSdk() {
  stellarWritePromise ??= import("./stellar-write");
  return stellarWritePromise;
}

let varialSdkPromise: Promise<typeof import("@stellar/varial-sdk")> | undefined;
function loadVarialSdk() {
  varialSdkPromise ??= import("@stellar/varial-sdk");
  return varialSdkPromise;
}

type Product = {
  id: string; name: string; category: string; maker: string; owner: string;
  issuer: string; repairs: number; warrantyExpiry: number;
  registeredAt: number; warrantyActive: boolean;
};
type Repair = {
  summary: string; technician: string; recorded_at: number | string | { toString(): string };
};

function unwrap(value: any): any {
  if (value && typeof value === "object" && "value" in value) return value.value;
  return value;
}

function displayProduct(raw: unknown, warranty: unknown): Product {
  const p = unwrap(raw);
  if (!p || typeof p !== "object") {
    throw new Error("The contract returned an unexpected product response.");
  }
  const expires = Number(p.warranty_expires_at?.toString?.() ?? p.warranty_expires_at);
  const registered = Number(p.registered_at?.toString?.() ?? p.registered_at);
  return {
    id: p.id, name: p.name, category: p.category, maker: p.manufacturer,
    owner: p.owner, issuer: p.issuer, repairs: Number(p.repair_count),
    warrantyExpiry: expires, registeredAt: registered,
    warrantyActive: Boolean(unwrap(warranty))
  };
}

function formatDate(seconds: number) {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toLocaleDateString(undefined, {
    day: "2-digit", month: "short", year: "numeric"
  });
}

function shortAddress(value: string) {
  return value ? `${value.slice(0, 6)}…${value.slice(-5)}` : "—";
}

function isValidProductId(value: string) {
  return PRODUCT_ID_PATTERN.test(value);
}

async function simulateRead(method: string, args: any[] = []) {
  const { Contract, RpcServer, scValToNative, TransactionBuilder } = await loadStellarReadSdk();
  const server = new RpcServer(RPC_URL);
  const account = await server.getAccount(READ_ACCOUNT);
  const contract = new Contract(CONTRACT_ID);
  const tx = new TransactionBuilder(account, {
    fee: "100", networkPassphrase: NETWORK_PASSPHRASE
  }).addOperation(contract.call(method, ...args)).setTimeout(30).build();

  const simulation: any = await server.simulateTransaction(tx);
  if ("error" in simulation && simulation.error) {
    throw new Error(String(simulation.error));
  }
  if (!("result" in simulation) || !simulation.result?.retval) {
    throw new Error(`The Soroban RPC did not return a value for ${method}.`);
  }
  return scValToNative(simulation.result.retval);
}

async function fetchPassport(id: string) {
  const { nativeToScVal } = await loadStellarReadSdk();
  const key = nativeToScVal(id, { type: "string" });
  const [product, warranty, repairs] = await Promise.all([
    simulateRead("get_product", [key]),
    simulateRead("warranty_status", [key]),
    simulateRead("get_repair_history", [key])
  ]);
  return {
    product: displayProduct(product, warranty),
    repairs: (unwrap(repairs) || []) as Repair[]
  };
}

function Button({
  children, onClick, size = "md", disabled = false, type = "button"
}: {
  children: React.ReactNode; onClick?: () => void;
  size?: "sm" | "md" | "lg"; disabled?: boolean; type?: "button" | "submit";
}) {
  return (
    <button type={type} className={`button button-${size}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function todayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

function StatusBadge({ children, variant = "success" }: {
  children: React.ReactNode; variant?: "success" | "warning";
}) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}

export default function App() {
  const [wallet, setWallet] = useState("");
  const [query, setQuery] = useState(DEMO_PRODUCT_ID);
  const [tab, setTab] = useState("all");
  const [notice, setNotice] = useState("");
  const [passport, setPassport] = useState<{ product: Product; repairs: Repair[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [hash, setHash] = useState("");
  const [repairSummary, setRepairSummary] = useState("");
  const [partsReference, setPartsReference] = useState("");
  const [repairStatus, setRepairStatus] = useState("");
  const [repairHash, setRepairHash] = useState("");
  const [warrantyDate, setWarrantyDate] = useState("");
  const [warrantyStatus, setWarrantyStatus] = useState("");
  const [warrantyHash, setWarrantyHash] = useState("");
  const [registration, setRegistration] = useState({
    id: "", name: "", category: "", manufacturer: "", owner: "", serialReference: "", expiry: ""
  });
  const [registrationStatus, setRegistrationStatus] = useState("");
  const [registrationHash, setRegistrationHash] = useState("");

  async function recordRepair() {
    const summary = repairSummary.trim();
    const reference = partsReference.trim();
    if (!passport || busy || loading || wallet !== TECHNICIAN_ACCOUNT) return;
    if (!summary || !reference) {
      setRepairStatus("Enter a repair summary and a parts reference.");
      return;
    }
    if (summary.length > 240 || reference.length > 240) {
      setRepairStatus("Each field must be 240 characters or fewer.");
      return;
    }
    const { id, name } = passport.product;
    const { Address, AssembledTransaction, nativeToScVal } = await loadStellarWriteSdk();
    const { requestAccess, getNetworkDetails, signAuthEntry, signTransaction } = await loadVarialSdk();
    if (!window.confirm(`Record this repair on Testnet?\nProduct: ${name} (${id})\nTechnician: ${wallet}\nSummary: ${summary}\nThe parts reference will be stored as a SHA-256 commitment.`)) return;
    setBusy(true);
    setRepairHash("");
    setRepairStatus("Checking technician authorization and Testnet wallet…");
    let confirmed = false;
    let submitted = false;
    try {
      const account = await requestAccess();
      if (account.error || account.address !== TECHNICIAN_ACCOUNT) throw new Error("Reconnect the authorized technician wallet.");
      const network = await getNetworkDetails();
      if (network.error || network.networkPassphrase !== NETWORK_PASSPHRASE) throw new Error("Switch Varial to Stellar Testnet.");
      const before = await fetchPassport(id);
      setPassport(before);
      const authorized = await simulateRead("is_technician", [new Address(TECHNICIAN_ACCOUNT).toScVal()]);
      if (!Boolean(unwrap(authorized))) throw new Error("This wallet is not authorized as a technician by the contract.");
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(reference)));
      const options = { address: TECHNICIAN_ACCOUNT, networkPassphrase: NETWORK_PASSPHRASE };
      setRepairStatus("Simulating repair record…");
      const tx = await AssembledTransaction.build({
        contractId: CONTRACT_ID, rpcUrl: RPC_URL, publicKey: TECHNICIAN_ACCOUNT,
        networkPassphrase: NETWORK_PASSPHRASE, method: "record_repair",
        args: [
          nativeToScVal(id, { type: "string" }),
          new Address(TECHNICIAN_ACCOUNT).toScVal(),
          nativeToScVal(summary, { type: "string" }),
          nativeToScVal(digest, { type: "bytes" })
        ],
        parseResultXdr: () => undefined,
        signAuthEntry: async (entry: string) => {
          const result = await signAuthEntry(entry, options);
          if (result.error || !result.signedAuthEntry || result.signerAddress !== TECHNICIAN_ACCOUNT)
            throw new Error(result.error?.message || "Technician authorization unavailable.");
          return { signedAuthEntry: result.signedAuthEntry, signerAddress: TECHNICIAN_ACCOUNT };
        },
        signTransaction: async (xdr: string) => {
          const result = await signTransaction(xdr, options);
          if (result.error || !result.signedTxXdr || result.signerAddress !== TECHNICIAN_ACCOUNT)
            throw new Error(result.error?.message || "Technician signature unavailable.");
          setRepairStatus("Submitting to Testnet…");
          return { signedTxXdr: result.signedTxXdr, signerAddress: TECHNICIAN_ACCOUNT };
        }
      });
      const required = tx.needsNonInvokerSigningBy();
      if (required.some(key => key !== TECHNICIAN_ACCOUNT)) throw new Error("Unexpected signer required. Refresh the passport.");
      setRepairStatus("Review the repair in Varial…");
      if (required.length) await tx.signAuthEntries({ address: TECHNICIAN_ACCOUNT });
      const sent = await tx.signAndSend({ watcher: {
        onSubmitted(response) {
          submitted = true;
          if (response?.hash) setRepairHash(response.hash);
          setRepairStatus("Waiting for Testnet confirmation…");
        }
      } });
      const result = sent.getTransactionResponse;
      if (result?.status === "FAILED") {
        setRepairStatus("Repair record failed on Testnet.");
        return;
      }
      if (result?.status !== "SUCCESS") throw new Error("Check the transaction before retrying.");
      confirmed = true;
      setRepairStatus("Repair confirmed. Checking the passport…");
      const after = await fetchPassport(id);
      setPassport(after);
      const newest = after.repairs.at(-1);
      if (after.product.repairs === before.product.repairs + 1 &&
          newest?.technician === TECHNICIAN_ACCOUNT && newest.summary === summary) {
        setRepairSummary("");
        setPartsReference("");
        setRepairStatus("Repair confirmed and verified on the passport. The parts reference was committed as a SHA-256 hash.");
      } else {
        setRepairStatus("Repair confirmed, but the refreshed history differs from expectations. Review the passport.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Wallet or RPC unavailable.";
      setRepairStatus(confirmed ? "Repair confirmed. Passport refresh failed. Reload before continuing."
        : (submitted ? "Confirmation pending or unknown. " : "Repair unconfirmed. ") + message);
    } finally {
      setBusy(false);
    }
  }

  async function extendWarranty() {
    if (!passport || busy || loading || wallet !== ISSUER_ACCOUNT ||
        passport.product.issuer !== ISSUER_ACCOUNT) return;
    if (!warrantyDate) {
      setWarrantyStatus("Choose the new warranty expiry date.");
      return;
    }
    const newExpiry = Math.floor(Date.parse(`${warrantyDate}T23:59:59Z`) / 1000);
    if (!Number.isFinite(newExpiry) || newExpiry <= passport.product.warrantyExpiry) {
      setWarrantyStatus("The new expiry must be later than the current warranty expiry.");
      return;
    }
    const { id, name } = passport.product;
    const { Address, AssembledTransaction, nativeToScVal } = await loadStellarWriteSdk();
    const { requestAccess, getNetworkDetails, signAuthEntry, signTransaction } = await loadVarialSdk();
    const expiryLabel = new Date(newExpiry * 1000).toLocaleDateString(undefined, {
      day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
    });
    if (!window.confirm(`Extend the warranty on Testnet?\nProduct: ${name} (${id})\nNew expiry: ${expiryLabel}\nIssuer: ${ISSUER_ACCOUNT}`)) return;
    setBusy(true);
    setWarrantyHash("");
    setWarrantyStatus("Checking issuer authorization and Testnet wallet…");
    let confirmed = false;
    let submitted = false;
    try {
      const account = await requestAccess();
      if (account.error || account.address !== ISSUER_ACCOUNT) throw new Error("Reconnect the product’s original issuer wallet.");
      const network = await getNetworkDetails();
      if (network.error || network.networkPassphrase !== NETWORK_PASSPHRASE) throw new Error("Switch Varial to Stellar Testnet.");
      const before = await fetchPassport(id);
      setPassport(before);
      if (before.product.issuer !== ISSUER_ACCOUNT) throw new Error("This account is not the product’s original issuer.");
      if (newExpiry <= before.product.warrantyExpiry) throw new Error("The warranty changed. Refresh and choose a later expiry.");
      const authorized = await simulateRead("is_issuer", [new Address(ISSUER_ACCOUNT).toScVal()]);
      if (!Boolean(unwrap(authorized))) throw new Error("This wallet is not authorized as an issuer by the contract.");
      const options = { address: ISSUER_ACCOUNT, networkPassphrase: NETWORK_PASSPHRASE };
      setWarrantyStatus("Simulating warranty extension…");
      const tx = await AssembledTransaction.build({
        contractId: CONTRACT_ID, rpcUrl: RPC_URL, publicKey: ISSUER_ACCOUNT,
        networkPassphrase: NETWORK_PASSPHRASE, method: "extend_warranty",
        args: [
          nativeToScVal(id, { type: "string" }),
          new Address(ISSUER_ACCOUNT).toScVal(),
          nativeToScVal(BigInt(newExpiry), { type: "u64" })
        ],
        parseResultXdr: () => undefined,
        signAuthEntry: async (entry: string) => {
          const result = await signAuthEntry(entry, options);
          if (result.error || !result.signedAuthEntry || result.signerAddress !== ISSUER_ACCOUNT)
            throw new Error(result.error?.message || "Issuer authorization unavailable.");
          return { signedAuthEntry: result.signedAuthEntry, signerAddress: ISSUER_ACCOUNT };
        },
        signTransaction: async (xdr: string) => {
          const result = await signTransaction(xdr, options);
          if (result.error || !result.signedTxXdr || result.signerAddress !== ISSUER_ACCOUNT)
            throw new Error(result.error?.message || "Issuer signature unavailable.");
          setWarrantyStatus("Submitting to Testnet…");
          return { signedTxXdr: result.signedTxXdr, signerAddress: ISSUER_ACCOUNT };
        }
      });
      const required = tx.needsNonInvokerSigningBy();
      if (required.some(key => key !== ISSUER_ACCOUNT)) throw new Error("Unexpected signer required. Refresh the passport.");
      setWarrantyStatus("Review the extension in Varial…");
      if (required.length) await tx.signAuthEntries({ address: ISSUER_ACCOUNT });
      const sent = await tx.signAndSend({ watcher: {
        onSubmitted(response) {
          submitted = true;
          if (response?.hash) setWarrantyHash(response.hash);
          setWarrantyStatus("Waiting for Testnet confirmation…");
        }
      } });
      const result = sent.getTransactionResponse;
      if (result?.status === "FAILED") {
        setWarrantyStatus("Warranty extension failed on Testnet.");
        return;
      }
      if (result?.status !== "SUCCESS") throw new Error("Check the transaction before retrying.");
      confirmed = true;
      setWarrantyStatus("Extension confirmed. Checking the passport…");
      const after = await fetchPassport(id);
      setPassport(after);
      if (after.product.warrantyExpiry === newExpiry) {
        setWarrantyDate("");
        setWarrantyStatus("Warranty extension confirmed and verified on the passport.");
      } else {
        setWarrantyStatus("Extension confirmed, but the refreshed expiry differs from expectations. Review the passport.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Wallet or RPC unavailable.";
      setWarrantyStatus(confirmed ? "Extension confirmed. Passport refresh failed. Reload before continuing."
        : (submitted ? "Confirmation pending or unknown. " : "Extension unconfirmed. ") + message);
    } finally {
      setBusy(false);
    }
  }

  async function registerProduct() {
    if (busy || loading || wallet !== ISSUER_ACCOUNT) return;
    const values = {
      id: registration.id.trim(),
      name: registration.name.trim(),
      category: registration.category.trim(),
      manufacturer: registration.manufacturer.trim(),
      owner: registration.owner.trim(),
      serialReference: registration.serialReference.trim(),
      expiry: registration.expiry
    };
    if (Object.values(values).some(value => !value)) {
      setRegistrationStatus("Complete every field before continuing.");
      return;
    }
    if (!isValidProductId(values.id)) {
      setRegistrationStatus("Use a passport ID of 1-80 letters, numbers, dots, underscores or hyphens. Start with a letter or number.");
      return;
    }
    const { Address, AssembledTransaction, StrKey, nativeToScVal } = await loadStellarWriteSdk();
    const { requestAccess, getNetworkDetails, signAuthEntry, signTransaction } = await loadVarialSdk();
    if (!StrKey.isValidEd25519PublicKey(values.owner)) {
      setRegistrationStatus("Enter a valid Stellar public key for the initial owner.");
      return;
    }
    const expiry = Math.floor(Date.parse(`${values.expiry}T23:59:59Z`) / 1000);
    if (!Number.isFinite(expiry) || expiry <= Math.floor(Date.now() / 1000)) {
      setRegistrationStatus("Choose a warranty expiry date in the future.");
      return;
    }
    const serialHash = new Uint8Array(await crypto.subtle.digest(
      "SHA-256", new TextEncoder().encode(values.serialReference)
    ));
    const expiryLabel = new Date(expiry * 1000).toLocaleDateString(undefined, {
      day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
    });
    if (!window.confirm(`Register a new product passport on Testnet?\nID: ${values.id}\nProduct: ${values.name}\nInitial owner: ${values.owner}\nWarranty through: ${expiryLabel}\nThe serial reference will be stored as a SHA-256 hash.`)) return;
    setBusy(true);
    setRegistrationHash("");
    setRegistrationStatus("Checking issuer authorization and Testnet wallet…");
    let confirmed = false;
    let submitted = false;
    try {
      const account = await requestAccess();
      if (account.error || account.address !== ISSUER_ACCOUNT) throw new Error("Reconnect the authorized issuer wallet.");
      const network = await getNetworkDetails();
      if (network.error || network.networkPassphrase !== NETWORK_PASSPHRASE) throw new Error("Switch Varial to Stellar Testnet.");
      const authorized = await simulateRead("is_issuer", [new Address(ISSUER_ACCOUNT).toScVal()]);
      if (!Boolean(unwrap(authorized))) throw new Error("This wallet is not authorized as an issuer by the contract.");
      const options = { address: ISSUER_ACCOUNT, networkPassphrase: NETWORK_PASSPHRASE };
      setRegistrationStatus("Simulating product registration…");
      const tx = await AssembledTransaction.build({
        contractId: CONTRACT_ID, rpcUrl: RPC_URL, publicKey: ISSUER_ACCOUNT,
        networkPassphrase: NETWORK_PASSPHRASE, method: "register_product",
        args: [
          new Address(ISSUER_ACCOUNT).toScVal(),
          new Address(values.owner).toScVal(),
          nativeToScVal(values.id, { type: "string" }),
          nativeToScVal(values.name, { type: "string" }),
          nativeToScVal(values.category, { type: "string" }),
          nativeToScVal(values.manufacturer, { type: "string" }),
          nativeToScVal(serialHash, { type: "bytes" }),
          nativeToScVal(BigInt(expiry), { type: "u64" })
        ],
        parseResultXdr: () => undefined,
        signAuthEntry: async (entry: string) => {
          const result = await signAuthEntry(entry, options);
          if (result.error || !result.signedAuthEntry || result.signerAddress !== ISSUER_ACCOUNT)
            throw new Error(result.error?.message || "Issuer authorization unavailable.");
          return { signedAuthEntry: result.signedAuthEntry, signerAddress: ISSUER_ACCOUNT };
        },
        signTransaction: async (xdr: string) => {
          const result = await signTransaction(xdr, options);
          if (result.error || !result.signedTxXdr || result.signerAddress !== ISSUER_ACCOUNT)
            throw new Error(result.error?.message || "Issuer signature unavailable.");
          setRegistrationStatus("Submitting to Testnet…");
          return { signedTxXdr: result.signedTxXdr, signerAddress: ISSUER_ACCOUNT };
        }
      });
      const required = tx.needsNonInvokerSigningBy();
      if (required.some(key => key !== ISSUER_ACCOUNT)) throw new Error("Unexpected signer required. Review the registration.");
      setRegistrationStatus("Review the registration in Varial…");
      if (required.length) await tx.signAuthEntries({ address: ISSUER_ACCOUNT });
      const sent = await tx.signAndSend({ watcher: {
        onSubmitted(response) {
          submitted = true;
          if (response?.hash) setRegistrationHash(response.hash);
          setRegistrationStatus("Waiting for Testnet confirmation…");
        }
      } });
      const result = sent.getTransactionResponse;
      if (result?.status === "FAILED") {
        setRegistrationStatus("Product registration failed on Testnet.");
        return;
      }
      if (result?.status !== "SUCCESS") throw new Error("Check the transaction before retrying.");
      confirmed = true;
      setRegistrationStatus("Registration confirmed. Checking the new passport…");
      const created = await fetchPassport(values.id);
      setPassport(created);
      setQuery(values.id);
      if (created.product.issuer === ISSUER_ACCOUNT && created.product.owner === values.owner) {
        setRegistrationStatus("Product registration confirmed and verified on the passport.");
        setRegistration({
          id: "", name: "", category: "", manufacturer: "", owner: "", serialReference: "", expiry: ""
        });
      } else {
        setRegistrationStatus("Registration confirmed, but the refreshed passport differs from expectations. Review it.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Wallet or RPC unavailable.";
      setRegistrationStatus(confirmed ? "Registration confirmed. Passport refresh failed. Look up the new product before continuing."
        : (submitted ? "Confirmation pending or unknown. " : "Registration unconfirmed. ") + message);
    } finally {
      setBusy(false);
    }
  }

  async function transfer() {
    const address = recipient.trim();
    if (!passport || busy || loading || !wallet || wallet !== passport.product.owner) return;
    const { id, name } = passport.product;
    const { Address, AssembledTransaction, StrKey, nativeToScVal } = await loadStellarWriteSdk();
    const { requestAccess, getNetworkDetails, signAuthEntry, signTransaction } = await loadVarialSdk();
    if (!StrKey.isValidEd25519PublicKey(address) || address === wallet) {
      setStatus("Enter a different, valid Stellar public key starting with G.");
      return;
    }
    if (!window.confirm(`Transfer ${name} (${id}) on Testnet?\nFrom ${wallet}\nTo ${address}\nOnly the new owner can transfer it back.`)) return;
    setBusy(true);
    setHash("");
    setRepairStatus("");
    setRepairHash("");
    setNotice("");
    setStatus("Checking owner and Testnet wallet…");
    let confirmed = false;
    let submitted = false;
    try {
      const account = await requestAccess();
      if (account.error || account.address !== wallet) throw new Error("Reconnect the current owner's wallet.");
      const network = await getNetworkDetails();
      if (network.error || network.networkPassphrase !== NETWORK_PASSPHRASE) throw new Error("Switch Varial to Stellar Testnet.");
      const before = await fetchPassport(id);
      setPassport(before);
      if (before.product.owner !== wallet) throw new Error("Ownership changed. Review the refreshed passport.");
      const options = { address: wallet, networkPassphrase: NETWORK_PASSPHRASE };
      setStatus("Simulating ownership transfer…");
      const tx = await AssembledTransaction.build({
        contractId: CONTRACT_ID, rpcUrl: RPC_URL, publicKey: wallet,
        networkPassphrase: NETWORK_PASSPHRASE, method: "transfer_ownership",
        args: [nativeToScVal(id, { type: "string" }), new Address(address).toScVal()],
        parseResultXdr: () => undefined,
        signAuthEntry: async (entry: string) => {
          const result = await signAuthEntry(entry, options);
          if (result.error || !result.signedAuthEntry || result.signerAddress !== wallet)
            throw new Error(result.error?.message || "Owner authorization unavailable.");
          return { signedAuthEntry: result.signedAuthEntry, signerAddress: wallet };
        },
        signTransaction: async (xdr: string) => {
          const result = await signTransaction(xdr, options);
          if (result.error || !result.signedTxXdr || result.signerAddress !== wallet)
            throw new Error(result.error?.message || "Owner signature unavailable.");
          setStatus("Submitting to Testnet…");
          return { signedTxXdr: result.signedTxXdr, signerAddress: wallet };
        }
      });
      const required = tx.needsNonInvokerSigningBy();
      if (required.some(key => key !== wallet)) throw new Error("Unexpected signer required. Refresh the passport.");
      setStatus("Review the transfer in Varial…");
      if (required.length) await tx.signAuthEntries({ address: wallet });
      const sent = await tx.signAndSend({ watcher: {
        onSubmitted(response) {
          submitted = true;
          if (response?.hash) setHash(response.hash);
          setStatus("Waiting for Testnet confirmation…");
        }
      } });
      const result = sent.getTransactionResponse;
      if (result?.status === "FAILED") {
        setStatus("Transfer failed on Testnet.");
        return;
      }
      if (result?.status !== "SUCCESS") throw new Error("Check the transaction before retrying.");
      confirmed = true;
      setRecipient("");
      setStatus("Transfer confirmed. Checking the passport…");
      const after = await fetchPassport(id);
      setPassport(after);
      const history = (records: Repair[]) => JSON.stringify(records, (_, value) =>
        typeof value === "bigint" ? value.toString() : value);
      setStatus(after.product.owner === address && history(before.repairs) === history(after.repairs)
        ? "Transfer confirmed. New owner verified and repair history unchanged."
        : "Transfer confirmed, but the owner or history differs from expectations. Review the passport.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Wallet or RPC unavailable.";
      setStatus(confirmed ? "Transfer confirmed. Passport refresh failed. Reload before continuing."
        : (submitted ? "Confirmation pending or unknown. " : "Transfer unconfirmed. ") + message);
    } finally {
      setBusy(false);
    }
  }

  const loadPassport = useCallback(async (id: string) => {
    const cleanId = id.trim();
    if (!isValidProductId(cleanId)) {
      setLoadError("Enter a passport ID using 1-80 letters, numbers, dots, underscores or hyphens. Start with a letter or number.");
      return;
    }
    setLoading(true);
    setRecipient("");
    setStatus("");
    setHash("");
    setRepairStatus("");
    setRepairHash("");
    setRepairSummary("");
    setPartsReference("");
    setWarrantyStatus("");
    setWarrantyHash("");
    setWarrantyDate("");
    setRegistrationStatus("");
    setRegistrationHash("");
    setLoadError("");
    setShowHistory(false);
    try {
      setPassport(await fetchPassport(cleanId));
    } catch (error) {
      setPassport(null);
      setLoadError(error instanceof Error ? error.message : "Could not read the Soroban contract.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadPassport(DEMO_PRODUCT_ID); }, [loadPassport]);

  async function connectWallet() {
    try {
      const { getNetworkDetails, isConnected, requestAccess } = await loadVarialSdk();
      const availability = await isConnected();
      if (!availability.isConnected) {
        setNotice("Varial wallet was not detected. Check that the extension is installed, enabled and unlocked, then refresh ReLoop.");
        return;
      }
      const result = await requestAccess();
      if (result.error) { setNotice(result.error.message); return; }
      if (!result.address) { setNotice("Wallet access was not granted."); return; }
      const network = await getNetworkDetails();
      if (network.error) { setNotice(network.error.message); return; }
      if (network.networkPassphrase !== NETWORK_PASSPHRASE) {
        setWallet("");
        setNotice("Your wallet is connected, but it is not on Stellar Testnet. Switch the wallet to Testnet before submitting transactions.");
        return;
      }
      setWallet(result.address);
      setNotice("Wallet connected on Stellar Testnet.");
    } catch {
      setNotice("Wallet connection was cancelled or unavailable.");
    }
  }

  const product = passport?.product;
  const repairs = passport?.repairs || [];
  const filtered = useMemo(() => {
    if (!product) return [];
    if (tab === "warranty" && !product.warrantyActive) return [];
    if (tab === "repaired" && product.repairs === 0) return [];
    return [product];
  }, [product, tab]);

  return (
    <main className="app">
      <header className="topbar">
        <a className="brand" href="/" aria-label="ReLoop home">
          <span className="brandMark"><Leaf size={19} /></span>
          <span>reloop<span className="brandDot">.</span></span>
        </a>
        <nav className="nav">
          <a className="navActive" href="#passports">Passports</a>
          <a href="#how">How it works</a>
          <a href="#network">Network</a>
        </nav>
        <div className="topActions">
          <span className="network"><i /> Stellar Testnet</span>
          <Button size="sm" disabled={busy} onClick={connectWallet}>
            <Wallet size={15} />{wallet ? shortAddress(wallet) : "Connect wallet"}
          </Button>
        </div>
      </header>

      <section className="hero">
        <div className="heroCopy">
          <div className="eyebrow"><span /> THE PRODUCT LIFECYCLE, ACCOUNTED FOR</div>
          <h1>Good products<br />deserve <em>longer lives.</em></h1>
          <p className="lead">A verifiable record of every repair, warranty and change of ownership. Built on Stellar. Designed for a more circular world.</p>
          <div className="heroButtons">
            <Button size="lg" onClick={() => document.getElementById("passports")?.scrollIntoView({ behavior: "smooth" })}>
              Explore passports <ArrowUpRight size={17} />
            </Button>
            <a className="textLink" href="#how">Discover ReLoop <ChevronRight size={15} /></a>
          </div>
          <div className="trustLine"><ShieldCheck size={15} /> Records read directly from Soroban <span>·</span> Stellar Testnet</div>
        </div>
        <div className="heroVisual">
          <div className="orbit orbitOne" /><div className="orbit orbitTwo" />
          <div className="heroCard">
            <div className="cardTop"><span>PRODUCT PASSPORT</span><StatusBadge>ON-CHAIN</StatusBadge></div>
            <div className="device">
              <div className="laptopScreen"><div className="screenGlow" /><span>RL</span></div>
              <div className="laptopBase" />
            </div>
            <div className="passportId">{product?.id || DEMO_PRODUCT_ID}</div>
            <div className="passportName">{product?.name || "Product passport"}</div>
            <div className="passportMeta">
              <span><Fingerprint size={13} /> On-chain identity</span>
              <span><ShieldCheck size={13} /> {product?.warrantyActive ? "Warranty active" : "Contract verified"}</span>
            </div>
            <div className="cardFoot"><span>STELLAR · TESTNET</span><span className="hash">SOROBAN</span></div>
          </div>
          <div className="floatingTag">
            <span className="tagIcon"><Wrench size={15} /></span>
            <span><b>Repair history</b><small>{product ? `${product.repairs} on-chain records` : "Read from contract"}</small></span>
            <StatusBadge>LIVE</StatusBadge>
          </div>
          <div className="visualCaption">A clearer history. A smarter second life.</div>
        </div>
      </section>

      <section className="metrics">
        <div><span className="metricIcon"><Box size={17} /></span><b>One passport</b><small>for every product</small></div>
        <div><span className="metricIcon"><FileCheck2 size={17} /></span><b>Verifiable records</b><small>not paper receipts</small></div>
        <div><span className="metricIcon"><Globe2 size={17} /></span><b>Open network</b><small>portable by design</small></div>
        <div><span className="metricIcon"><Leaf size={17} /></span><b>Longer lifecycles</b><small>less waste, more trust</small></div>
      </section>

      <section id="passports" className="passports">
        <div className="sectionHead">
          <div>
            <div className="eyebrow">SOROBAN PRODUCT PASSPORT</div>
            <h2>Passports <span>that travel with products.</span></h2>
            <p>Look up a product by its on-chain passport ID. Data below is fetched from the deployed Testnet contract.</p>
          </div>
          <Button onClick={() => document.getElementById("register-product")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <Plus size={16} /> Register a product
          </Button>
        </div>

        <form className="toolbar" onSubmit={event => { event.preventDefault(); void loadPassport(query); }}>
          <div className="search">
            <Search size={16} />
            <input required maxLength={PRODUCT_ID_MAX_LENGTH} pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,79}"
              title="Use 1-80 letters, numbers, dots, underscores or hyphens. Start with a letter or number."
              value={query} onChange={e => setQuery(e.target.value)} placeholder="Enter a passport ID" />
          </div>
          <Button type="submit" size="sm" disabled={loading || busy || !isValidProductId(query.trim())}>
            <RefreshCw size={14} />{loading ? "Reading…" : "Look up"}
          </Button>
          <div className="tabs" role="tablist" aria-label="Filter passports">
            {["all", "warranty", "repaired"].map(value => (
              <button key={value} role="tab" aria-selected={tab === value} className={tab === value ? "tabActive" : ""} onClick={() => setTab(value)}>
                {value === "all" ? "All" : value === "warranty" ? "In warranty" : "Repaired"}
              </button>
            ))}
          </div>
        </form>

        {loading && <div className="empty"><RefreshCw size={22} /><b>Reading Soroban contract…</b><span>Fetching product, warranty and repair history from Stellar Testnet.</span></div>}
        {!loading && loadError && <div className="empty"><CircleHelp size={24} /><b>Passport could not be loaded</b><span>{loadError}</span></div>}
        {!loading && !loadError && filtered.length > 0 && (
          <div className="productGrid">
            {filtered.map(p => (
              <article className="productCard" key={p.id}>
                <div className="productVisual">
                  <span className="productType">{p.category}</span>
                  <div className="productGlyph">
                    {p.category.toLowerCase().includes("phone") ? <Smartphone size={66} strokeWidth={1.1} /> :
                      p.category.toLowerCase().includes("laptop") ? <div className="miniLaptop"><div /><i /></div> :
                        <Cpu size={66} strokeWidth={1.1} />}
                  </div>
                  <span className="serial">ON-CHAIN RECORD</span>
                </div>
                <div className="productInfo">
                  <div className="productId">{p.id}<a href={EXPLORER_URL} target="_blank" rel="noreferrer" aria-label="Open contract in Stellar Expert"><ExternalLink size={13} /></a></div>
                  <h3>{p.name}</h3>
                  <div className="maker">{p.maker} <span>·</span> Registered {formatDate(p.registeredAt)}</div>
                  <div className="maker">Owner: <code>{shortAddress(p.owner)}</code></div>
                  <div className="productBottom">
                    <StatusBadge variant={p.warrantyActive ? "success" : "warning"}>
                      <i className="statusDot" /> {p.warrantyActive ? "Active warranty" : "Warranty expired"}
                    </StatusBadge>
                    <span className="repairs">{p.repairs} repairs</span>
                  </div>
                  <div className="maker">Warranty through {formatDate(p.warrantyExpiry)}</div>
                  <button className="viewButton" onClick={() => setShowHistory(v => !v)}>
                    {showHistory ? "Hide repair history" : "View repair history"} <ChevronRight size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && !loadError && filtered.length === 0 && (
          <div className="empty"><Search size={24} /><b>No passports match this filter</b><span>Try another filter or enter a different on-chain passport ID.</span></div>
        )}
        {product && !loading && (filtered.length > 0 || status) && (
          <section className="historyPanel transferPanel">
            <h3>Transfer ownership · {product.id}</h3>
            <p>Current owner <code>{product.owner}</code></p>
            {wallet === product.owner && wallet ? <>
              <label>Recipient’s Stellar public key
                <input required maxLength={56} pattern="G[A-Z2-7]{55}" title="Enter a valid Stellar public key starting with G." placeholder="G…" autoComplete="off" spellCheck={false}
                  disabled={busy} value={recipient} onChange={e => setRecipient(e.target.value)} />
              </label>
              <Button disabled={busy || !recipient.trim()} onClick={transfer}>
                {busy ? "Transferring…" : "Review Testnet transfer"}
              </Button>
            </> : <p>Connect the current owner’s Testnet wallet to transfer this passport.</p>}
            <p role="status">{status}</p>
            {hash && <a href={`https://stellar.expert/explorer/testnet/tx/${hash}`} target="_blank" rel="noreferrer">View transaction on Stellar Expert ↗</a>}
          </section>
        )}
        {product && !loading && !loadError && (
          <section className="historyPanel transferPanel">
            <h3>Extend warranty · {product.id}</h3>
            <p>Current expiry <code>{formatDate(product.warrantyExpiry)}</code></p>
            {wallet === ISSUER_ACCOUNT && product.issuer === ISSUER_ACCOUNT ? <>
              <p>Original issuer <code>{ISSUER_ACCOUNT}</code></p>
              <label>New warranty expiry
                <input required type="date" min={new Date(product.warrantyExpiry * 1000).toISOString().slice(0, 10)}
                  disabled={busy} value={warrantyDate} onChange={e => setWarrantyDate(e.target.value)} />
              </label>
              <p className="fieldHint">The new expiry must be later than the current one. Warranty expiry dates are public on-chain.</p>
              <Button disabled={busy || !warrantyDate} onClick={extendWarranty}>
                {busy ? "Extending warranty…" : "Review Testnet extension"}
              </Button>
            </> : <p>Connect the product’s original authorized Issuer Testnet wallet to extend its warranty.</p>}
            <p role="status">{warrantyStatus}</p>
            {warrantyHash && <a href={`https://stellar.expert/explorer/testnet/tx/${warrantyHash}`} target="_blank" rel="noreferrer">View warranty transaction on Stellar Expert ↗</a>}
          </section>
        )}
        {!loading && !loadError && (
          <section id="register-product" className="historyPanel transferPanel">
            <h3>Register a product passport</h3>
            {wallet === ISSUER_ACCOUNT ? <>
              <p>Authorized issuer <code>{ISSUER_ACCOUNT}</code></p>
              <label>Passport ID
                <input required maxLength={PRODUCT_ID_MAX_LENGTH} pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,79}" title="Use 1-80 letters, numbers, dots, underscores or hyphens. Start with a letter or number." placeholder="Unique product ID" disabled={busy}
                  value={registration.id} onChange={e => setRegistration({ ...registration, id: e.target.value })} />
              </label>
              <label>Product name
                <input required maxLength={120} placeholder="Product name" disabled={busy}
                  value={registration.name} onChange={e => setRegistration({ ...registration, name: e.target.value })} />
              </label>
              <label>Category
                <input required maxLength={80} placeholder="Category" disabled={busy}
                  value={registration.category} onChange={e => setRegistration({ ...registration, category: e.target.value })} />
              </label>
              <label>Manufacturer
                <input required maxLength={120} placeholder="Manufacturer" disabled={busy}
                  value={registration.manufacturer} onChange={e => setRegistration({ ...registration, manufacturer: e.target.value })} />
              </label>
              <label>Initial owner’s Stellar public key
                <input required maxLength={56} pattern="G[A-Z2-7]{55}" title="Enter a valid Stellar public key starting with G." placeholder="G…" autoComplete="off" spellCheck={false} disabled={busy}
                  value={registration.owner} onChange={e => setRegistration({ ...registration, owner: e.target.value })} />
              </label>
              <label>Serial reference
                <input required maxLength={240} placeholder="Private service or serial reference" disabled={busy}
                  value={registration.serialReference} onChange={e => setRegistration({ ...registration, serialReference: e.target.value })} />
              </label>
              <label>Initial warranty expiry
                <input required type="date" min={todayUtcDate()} disabled={busy} value={registration.expiry}
                  onChange={e => setRegistration({ ...registration, expiry: e.target.value })} />
              </label>
              <p className="fieldHint">Product details are public on-chain. Only a SHA-256 hash of the serial reference is stored, and short or guessable references may be revealed. Do not enter confidential data.</p>
              <Button disabled={busy || Object.values(registration).some(value => !value.trim())} onClick={registerProduct}>
                {busy ? "Registering…" : "Review Testnet registration"}
              </Button>
            </> : <p>Connect the authorized Issuer Testnet wallet to register a product.</p>}
            <p role="status">{registrationStatus}</p>
            {registrationHash && <a href={`https://stellar.expert/explorer/testnet/tx/${registrationHash}`} target="_blank" rel="noreferrer">View registration on Stellar Expert ↗</a>}
          </section>
        )}
        {product && !loading && !loadError && (
          <section className="historyPanel transferPanel repairPanel">
            <h3>Record a repair · {product.id}</h3>
            {wallet === TECHNICIAN_ACCOUNT ? <>
              <p>Authorized technician <code>{TECHNICIAN_ACCOUNT}</code></p>
              <label>Repair summary
                <input required maxLength={240} placeholder="Describe the work completed"
                  disabled={busy} value={repairSummary} onChange={e => setRepairSummary(e.target.value)} />
              </label>
              <label>Parts reference
                <input required maxLength={240} placeholder="Internal parts or service reference"
                  disabled={busy} value={partsReference} onChange={e => setPartsReference(e.target.value)} />
              </label>
              <p className="fieldHint">The summary is public on-chain. The parts reference is stored as a public SHA-256 hash, which can reveal short or guessable values. Keep confidential details out of both fields and retain the original reference in your service records.</p>
              <Button disabled={busy || !repairSummary.trim() || !partsReference.trim()} onClick={recordRepair}>
                {busy ? "Recording repair…" : "Review Testnet repair"}
              </Button>
            </> : <p>Connect the authorized Technician Testnet wallet to record a repair.</p>}
            <p role="status">{repairStatus}</p>
            {repairHash && <a href={`https://stellar.expert/explorer/testnet/tx/${repairHash}`} target="_blank" rel="noreferrer">View repair transaction on Stellar Expert ↗</a>}
          </section>
        )}
        {showHistory && !loading && (
          <div className="historyPanel">
            <h3>Verified repair history</h3>
            {repairs.length ? repairs.map((repair, index) => (
              <div className="historyRow" key={index}>
                <Wrench size={16} />
                <div><b>{repair.summary}</b><small>{shortAddress(repair.technician)} · {formatDate(Number(repair.recorded_at?.toString?.() ?? repair.recorded_at))}</small></div>
                <StatusBadge>On-chain</StatusBadge>
              </div>
            )) : <p>No repair records have been recorded for this product.</p>}
          </div>
        )}
        <div className="demoNote"><CircleHelp size={15} /> Live reads from contract <code>{CONTRACT_ID.slice(0, 8)}…{CONTRACT_ID.slice(-6)}</code>. This view currently supports lookup by known passport ID; a product indexer is not connected.</div>
      </section>

      <section id="how" className="how">
        <div className="eyebrow">BUILT FOR THE ENTIRE LIFECYCLE</div>
        <h2>Trust, at every <em>turn.</em></h2>
        <div className="steps">
          <div><span>01</span><div className="stepIcon"><Box /></div><h3>Create a passport</h3><p>An authorized issuer registers a product identity and its original warranty terms on Soroban.</p></div>
          <div><span>02</span><div className="stepIcon"><Wrench /></div><h3>Record every repair</h3><p>Authorized technicians append signed service records that cannot be quietly rewritten.</p></div>
          <div><span>03</span><div className="stepIcon"><ArrowUpRight /></div><h3>Pass it forward</h3><p>Ownership moves to a new Stellar account with the product's verifiable history intact.</p></div>
        </div>
      </section>

      <section id="network" className="networkPanel">
        <div>
          <div className="eyebrow">BUILT ON STELLAR</div>
          <h2>Not a database pretending to be a blockchain.</h2>
          <p>Product ownership, repair authorization and warranty state are enforced by the deployed Soroban contract. The app reads the contract directly; it does not maintain a competing source of truth.</p>
          <div className="networkFacts">
            <span><BadgeCheck size={15} /> Contract-enforced permissions</span>
            <span><Fingerprint size={15} /> Wallet-owned identity</span>
            <span><Clock3 size={15} /> Testnet contract state</span>
          </div>
        </div>
        <div className="networkGraphic">
          <div className="networkRing">
            <div className="networkCore"><Leaf size={30} /><b>Soroban</b><small>SMART CONTRACTS</small></div>
            <span className="node nodeA" /><span className="node nodeB" /><span className="node nodeC" />
          </div>
          <div className="networkLabel">STELLAR TESTNET <i /> CONTRACT CONNECTED</div>
          <a href={EXPLORER_URL} target="_blank" rel="noreferrer" className="textLink">View contract on Stellar Expert <ArrowUpRightFromSquare size={13} /></a>
        </div>
      </section>

      <footer className="footer">
        <a className="brand" href="/"><span className="brandMark"><Leaf size={17} /></span><span>reloop<span className="brandDot">.</span></span></a>
        <span>Built for products that deserve a second life.</span>
        <span className="footerRight">OPEN SOURCE · STELLAR TESTNET</span>
      </footer>
      {notice && <div className="notice" role="status"><CircleHelp size={17} /><span>{notice}</span><button onClick={() => setNotice("")}>Dismiss</button></div>}
    </main>
  );
}
