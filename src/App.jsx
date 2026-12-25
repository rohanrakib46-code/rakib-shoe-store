import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db, configured, adminEmail } from "./firebase";

const COLLECTIONS = [
  "products",
  "sales",
  "customers",
  "expenses",
  "staff",
  "salaries",
  "suppliers",
  "movements",
  "payments",
];

const DEFAULT_SETTINGS = {
  brand: "BATA",
  shop: "RAKIB SHOE",
  address:
    "Alongkar Shopping Complex, Underground Floor, Shop No. 30, Pahartali, Chattogram",
  tel: "01750804210",
  bkash: "01975657103",
  width: "48",
  policy:
    "Exchange is available for unused products. No cash refunds. Used products are not eligible for return or exchange.",
  footer: "Thank you for shopping with us! Please visit again.",
};

const APP_STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; background: #fff; border-bottom: 1px solid #e2e8f0; }
  header small { display: block; color: #64748b; }
  nav { display: flex; gap: 8px; flex-wrap: wrap; padding: 12px 16px; background: #fff; border-bottom: 1px solid #e2e8f0; }
  main { max-width: 1120px; margin: 0 auto; padding: 16px; }
  fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: 14px; }
  section, article { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; display: grid; gap: 10px; }
  .fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
  .split { display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; align-items: start; }
  @media (max-width: 820px) { .split { grid-template-columns: 1fr; } }
  .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
  .line { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px dashed #e2e8f0; }
  .line small { display: block; color: #64748b; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  label { display: grid; gap: 5px; font-size: 13px; font-weight: 600; }
  input, select { width: 100%; padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; background: #fff; }
  button { padding: 9px 13px; border: 0; border-radius: 8px; background: #0f172a; color: #fff; font-weight: 700; cursor: pointer; }
  button.secondary { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
  button.active { background: #0f172a; color: #fff; }
  .notice { background: #ecfeff; border: 1px solid #06b6d4; color: #0e7490; padding: 10px 12px; border-radius: 10px; font-weight: 600; }
  .login { max-width: 380px; margin: 48px auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; display: grid; gap: 12px; }
  .overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); display: flex; align-items: center; justify-content: center; padding: 14px; z-index: 50; overflow: auto; }
  .receipt { background: #fff; border-radius: 12px; padding: 14px; width: 100%; max-width: var(--paper, 48mm); min-width: 240px; }
  .paper { font-family: "Courier New", monospace; font-size: 11px; color: #000; }
  .paper h2 { margin: 4px 0; font-size: 14px; }
  .receipt-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }
  @media print {
    body > * { display: none !important; }
    .overlay { position: static; background: none; padding: 0; display: block; }
    .receipt { max-width: var(--paper, 48mm); width: var(--paper, 48mm); border: 0; padding: 0; }
    .receipt-actions { display: none !important; }
  }
`;

const money = (n) => "BDT " + Number(n || 0).toLocaleString("en-US");

const date = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const stamp = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());

const newId = () => doc(collection(db, "sales")).id;

const num = (v) => {
  const n = Number(v);
  if (v === "" || !Number.isFinite(n) || n < 0) {
    throw new Error("Enter a valid non-negative number.");
  }
  return n;
};

const base = () => ({
  day: date(),
  createdAt: serverTimestamp(),
  createdIso: new Date().toISOString(),
});

const emptyProduct = {
  name: "",
  brand: "Bata",
  sku: "",
  barcode: "",
  category: "Men",
  cost: "",
  price: "",
  size: "",
  color: "",
  stock: "",
};

const fields = (obj, set, items) =>
  items.map(([key, label, type]) => (
    <label key={key}>
      {label}
      <input
        type={type || "text"}
        value={obj[key] ?? ""}
        onChange={(e) => set({ ...obj, [key]: e.target.value })}
      />
    </label>
  ));

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <main className="login">
          <h2>App Error</h2>
          <p>{this.state.error.message || "Unexpected error occurred."}</p>
          <button onClick={() => window.location.reload()}>Reload</button>
        </main>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState({});
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [tab, setTab] = useState("Dashboard");
  const [product, setProduct] = useState(emptyProduct);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [phone, setPhone] = useState("");
  const [customer, setCustomer] = useState("");
  const [paid, setPaid] = useState("");
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState("Cash");
  const [receipt, setReceipt] = useState(null);
  const [form, setForm] = useState({});
  const [stockEdit, setStockEdit] = useState(null);
  const [reportDay, setReportDay] = useState(date());

  const pending = useRef(null);
  const lock = useRef(false);

  const normalizedAdmin = String(adminEmail || "").trim().toLowerCase();
  const admin =
    !!user &&
    (!normalizedAdmin || user.email?.toLowerCase() === normalizedAdmin);

  useEffect(() => {
    if (!configured) {
      setReady(true);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!admin) return;

    const subscriptions = COLLECTIONS.map((name) =>
      onSnapshot(
        collection(db, name),
        (snap) => {
          setData((old) => ({
            ...old,
            [name]: snap.docs
              .map((d) => ({ ...d.data(), id: d.id }))
              .sort((a, b) =>
                (b.createdIso || "").localeCompare(a.createdIso || "")
              ),
          }));
        },
        (err) => setMessage(err.message)
      )
    );

    subscriptions.push(
      onSnapshot(
        doc(db, "settings", "receiptConfig"),
        (snap) => {
          if (snap.exists()) {
            setSettings({ ...DEFAULT_SETTINGS, ...snap.data() });
          }
        },
        (err) => setMessage(err.message)
      )
    );

    return () => subscriptions.forEach((unsub) => unsub());
  }, [admin]);

  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (err) {
      setMessage(err.message || String(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const list = (name) => data[name] || [];
  const sum = (arr, key) => arr.reduce((a, x) => a + Number(x[key] || 0), 0);

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const disc = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = subtotal - disc;
  const payment = paid === "" ? total : Number(paid);
  const due = Math.max(0, total - payment);

  const addCart = (p, v) => {
    const key = `${p.id}_${v.id}`;
    setCart((old) => {
      const hit = old.find((x) => x.key === key);
      if (hit) {
        if (hit.qty >= v.qty) return old;
        return old.map((x) => (x.key === key ? { ...x, qty: x.qty + 1 } : x));
      }
      if (v.qty <= 0) return old;
      return [
        ...old,
        {
          key,
          productId: p.id,
          variantId: v.id,
          name: p.name,
          sku: p.sku || "",
          size: v.size,
          color: v.color,
          price: Number(p.price),
          cost: Number(p.cost),
          qty: 1,
          max: v.qty,
        },
      ];
    });
  };

  const changeQty = (key, delta) => {
    setCart((old) =>
      old
        .map((x) =>
          x.key === key ? { ...x, qty: Math.min(x.max, x.qty + delta) } : x
        )
        .filter((x) => x.qty > 0)
    );
  };

  const saveProduct = () =>
    run(async () => {
      if (
        !product.name.trim() ||
        !product.size.trim() ||
        !product.color.trim()
      ) {
        throw new Error("Name, size and colour required.");
      }
      const quantity = num(product.stock);
      if (!Number.isInteger(quantity)) {
        throw new Error("Stock must be a whole number.");
      }
      const cost = num(product.cost);
      const price = num(product.price);
      const ref = doc(collection(db, "products"));
      const variantId = newId();

      await runTransaction(db, async (tx) => {
        tx.set(ref, {
          name: product.name.trim(),
          brand: product.brand,
          sku: product.sku.trim() || ref.id,
          barcode: product.barcode.trim(),
          category: product.category,
          cost,
          price,
          variants: [
            {
              id: variantId,
              size: product.size.trim(),
              color: product.color.trim(),
              qty: quantity,
            },
          ],
          ...base(),
        });

        tx.set(doc(collection(db, "movements")), {
          productId: ref.id,
          variantId,
          type: "Opening",
          qty: quantity,
          ...base(),
        });
      });

      setProduct(emptyProduct);
      setMessage("Product saved.");
    });

  const addVariant = (p) =>
    run(async () => {
      if (!stockEdit?.size || !stockEdit?.color) {
        throw new Error("Size and colour required.");
      }
      const quantity = num(stockEdit.qty);
      if (!Number.isInteger(quantity)) {
        throw new Error("Invalid stock quantity.");
      }
      const variantId = newId();

      await runTransaction(db, async (tx) => {
        const ref = doc(db, "products", p.id);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error("Product missing.");

        const variants = snap.data().variants || [];
        if (
          variants.some(
            (v) =>
              v.size === stockEdit.size.trim() &&
              v.color.toLowerCase() === stockEdit.color.trim().toLowerCase()
          )
        ) {
          throw new Error("Variant already exists.");
        }

        tx.update(ref, {
          variants: [
            ...variants,
            {
              id: variantId,
              size: stockEdit.size.trim(),
              color: stockEdit.color.trim(),
              qty: quantity,
            },
          ],
        });

        tx.set(doc(collection(db, "movements")), {
          productId: p.id,
          variantId,
          type: "New variant",
          qty: quantity,
          ...base(),
        });
      });

      setStockEdit(null);
      setMessage("Variant added.");
    });

  const adjust = (p, v, delta) =>
    run(async () => {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, "products", p.id);
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error("Product missing.");

        const variants = (snap.data().variants || []).map((x) => ({ ...x }));
        const hit = variants.find((x) => x.id === v.id);
        if (!hit || hit.qty + delta < 0) {
          throw new Error("Invalid stock.");
        }
        hit.qty += delta;

        tx.update(ref, { variants });
        tx.set(doc(collection(db, "movements")), {
          productId: p.id,
          variantId: v.id,
          type: "Adjustment",
          qty: delta,
          ...base(),
        });
      });

      setMessage("Stock updated.");
    });

  const checkout = () =>
    run(async () => {
      if (!cart.length) throw new Error("Cart is empty.");
      if (
        !Number.isFinite(payment) ||
        payment < 0 ||
        payment > total ||
        Number(discount) < 0 ||
        !Number.isFinite(Number(discount)) ||
        Number(discount) > subtotal
      ) {
        throw new Error("Invalid payment or discount.");
      }

      const ph = phone.trim().replace(/\s/g, "");
      if ((due > 0 || ph) && !/^01[3-9]\d{8}$/.test(ph)) {
        throw new Error("Enter a valid 11-digit mobile number.");
      }

      if (!pending.current) pending.current = newId();
      const saleRef = doc(db, "sales", pending.current);
      const receiptSettings = { ...settings };

      const result = await runTransaction(db, async (tx) => {
        const existing = await tx.get(saleRef);
        if (existing.exists()) {
          return { ...existing.data(), id: saleRef.id };
        }

        const counter = doc(db, "settings", "counter");
        const counterSnap = await tx.get(counter);
        const seq =
          (counterSnap.exists() ? Number(counterSnap.data().seq || 0) : 0) + 1;

        const grouped = new Map();
        for (const c of cart) {
          if (!grouped.has(c.productId)) grouped.set(c.productId, []);
          grouped.get(c.productId).push(c);
        }

        const updates = [];
        for (const [pid, items] of grouped) {
          const ref = doc(db, "products", pid);
          const snap = await tx.get(ref);
          if (!snap.exists()) throw new Error("Product missing.");

          const p = snap.data();
          const variants = (p.variants || []).map((v) => ({ ...v }));

          for (const c of items) {
            const v = variants.find((v) => v.id === c.variantId);
            if (
              !v ||
              v.qty < c.qty ||
              !Number.isInteger(c.qty) ||
              c.qty <= 0
            ) {
              throw new Error("Insufficient stock: " + c.name);
            }
            if (p.price !== c.price || p.cost !== c.cost) {
              throw new Error("Price changed. Refresh cart.");
            }
            v.qty -= c.qty;
          }

          updates.push([ref, variants]);
        }

        const customerRef = ph ? doc(db, "customers", ph) : null;
        const customerSnap = customerRef ? await tx.get(customerRef) : null;

        const rec = {
          receiptNo: "RS-" + String(seq).padStart(6, "0"),
          items: cart.map(({ key, max, ...x }) => x),
          subtotal,
          discount: disc,
          total,
          paid: payment,
          due,
          cost: cart.reduce((s, c) => s + c.cost * c.qty, 0),
          customer: customer.trim() || "Walk-in Customer",
          phone: ph,
          method,
          settings: receiptSettings,
          dateLabel: stamp(),
          ...base(),
        };

        for (const [ref, variants] of updates) {
          tx.update(ref, { variants });
        }

        tx.set(counter, { seq }, { merge: true });
        tx.set(saleRef, rec);

        if (customerRef) {
          const prev = customerSnap.exists() ? customerSnap.data() : {};
          tx.set(
            customerRef,
            {
              name: customer.trim() || prev.name || "Customer",
              phone: ph,
              due: Number(prev.due || 0) + due,
              totalSpent: Number(prev.totalSpent || 0) + total,
            },
            { merge: true }
          );
        }

        for (const c of cart) {
          tx.set(doc(collection(db, "movements")), {
            productId: c.productId,
            variantId: c.variantId,
            qty: -c.qty,
            type: "Sale",
            saleId: saleRef.id,
            ...base(),
          });
        }

        return { ...rec, id: saleRef.id };
      });

      pending.current = null;
      setCart([]);
      setPhone("");
      setCustomer("");
      setPaid("");
      setDiscount("");
      setReceipt(result);
      setMessage("Sale saved.");
    });

  const simpleSave = (name, values) =>
    run(async () => {
      await setDoc(doc(collection(db, name)), {
        ...values,
        ...base(),
      });
      setForm({});
      setMessage("Saved.");
    });

  const collect = (c) =>
    run(async () => {
      const amount = num(form.amount);
      if (amount <= 0) throw new Error("Enter amount.");

      await runTransaction(db, async (tx) => {
        const ref = doc(db, "customers", c.id);
        const snap = await tx.get(ref);
        if (!snap.exists() || amount > Number(snap.data().due || 0)) {
          throw new Error("Amount exceeds due.");
        }
        tx.update(ref, { due: Number(snap.data().due) - amount });
        tx.set(doc(collection(db, "payments")), {
          customerId: c.id,
          phone: c.phone,
          amount,
          method: form.method || "Cash",
          type: "Due collection",
          ...base(),
        });
      });

      setForm({});
      setMessage("Payment recorded.");
    });

  const saveSalary = () =>
    run(async () => {
      if (!form.staffId) throw new Error("Select staff.");
      const amount = num(form.amount);
      if (amount <= 0) throw new Error("Enter amount.");

      await setDoc(doc(collection(db, "salaries")), {
        staffId: form.staffId,
        amount,
        note: form.note || "",
        ...base(),
      });
      setForm({});
      setMessage("Salary recorded.");
    });

  const saveSettings = () =>
    run(async () => {
      await setDoc(doc(db, "settings", "receiptConfig"), settings);
      setMessage("Settings saved.");
    });

  const exportData = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            data,
            receiptConfig: settings,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rakib-shoe-" + date() + ".json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const login = (e) => {
    e.preventDefault();
    run(async () => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    });
  };

  if (!configured) {
    return (
      <>
        <style>{APP_STYLES}</style>
        <main className="login">
          <h2>Rakib Shoe POS setup</h2>
          <p>Configure Firebase environment variables first.</p>
        </main>
      </>
    );
  }

  if (!ready) {
    return (
      <>
        <style>{APP_STYLES}</style>
        <main>Loading...</main>
      </>
    );
  }

  if (!admin) {
    return (
      <>
        <style>{APP_STYLES}</style>
        <main className="login">
          <h1>Rakib Shoe POS</h1>
          <p>Admin access only</p>
          {user ? (
            <>
              <p>Account not authorized.</p>
              <button onClick={() => signOut(auth)}>Sign out</button>
            </>
          ) : (
            <form onSubmit={login}>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>
              <button disabled={busy}>Admin login</button>
            </form>
          )}
          {message && <p role="alert">{message}</p>}
        </main>
      </>
    );
  }

  const tabs = [
    "Dashboard",
    "POS",
    "Stock",
    "Customers",
    "Suppliers",
    "Expenses",
    "Staff & Salary",
    "Sales History",
    "Reports",
    "Settings",
  ];

  const daily = list("sales").filter((s) => s.day === date());
  const stock = list("products").reduce(
    (a, p) => a + (p.variants || []).reduce((s, v) => s + Number(v.qty || 0), 0),
    0
  );
  const report = list("sales").filter((s) => s.day === reportDay);
  const exps = list("expenses").filter((s) => s.day === reportDay);
  const sals = list("salaries").filter((s) => s.day === reportDay);

  return (
    <>
      <style>{APP_STYLES}</style>
      <header>
        <div>
          <strong>RAKIB SHOE</strong>
          <small>Business management · Admin</small>
        </div>
        <button
          className="secondary"
          onClick={() => {
            setData({});
            setSettings(DEFAULT_SETTINGS);
            setCart([]);
            setReceipt(null);
            setMessage("");
            signOut(auth);
          }}
        >
          Logout
        </button>
      </header>

      <nav>
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : "secondary"}
            onClick={() => {
              setTab(t);
              setForm({});
              setMessage("");
              setStockEdit(null);
            }}
          >
            {t}
          </button>
        ))}
      </nav>

      <main>
        {message && <p className="notice">{message}</p>}
        <h1>{tab}</h1>

        <fieldset disabled={busy}>
          {tab === "Dashboard" && (
            <>
              <div className="metrics">
                {[
                  ["Today sales", money(sum(daily, "total"))],
                  [
                    "Today gross profit",
                    money(sum(daily, "total") - sum(daily, "cost")),
                  ],
                  ["Stock pairs", stock],
                  ["Customer dues", money(sum(list("customers"), "due"))],
                  [
                    "Today expenses",
                    money(
                      sum(
                        list("expenses").filter((x) => x.day === date()),
                        "amount"
                      )
                    ),
                  ],
                ].map(([label, value]) => (
                  <article key={label}>
                    <small>{label}</small>
                    <h2>{value}</h2>
                  </article>
                ))}
              </div>

              <h2>Low stock</h2>
              {list("products").flatMap((p) =>
                (p.variants || [])
                  .filter((v) => v.qty <= 2)
                  .map((v) => (
                    <p key={p.id + v.id}>
                      {p.name} · {v.size} · {v.color} — {v.qty} pairs
                    </p>
                  ))
              )}

              <button onClick={() => setTab("POS")}>Start billing</button>
            </>
          )}

          {tab === "POS" && (
            <div className="split">
              <section>
                <input
                  placeholder="Search name, SKU or barcode"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                {list("products")
                  .filter((p) =>
                    [p.name, p.sku, p.barcode].some((x) =>
                      String(x || "").toLowerCase().includes(search.toLowerCase())
                    )
                  )
                  .map((p) => (
                    <article key={p.id}>
                      <b>
                        {p.name} · {money(p.price)}
                      </b>
                      <small>{p.sku}</small>
                      <div className="actions">
                        {(p.variants || []).map((v) => (
                          <button
                            key={v.id}
                            disabled={!v.qty}
                            className="secondary"
                            onClick={() => addCart(p, v)}
                          >
                            {v.size} / {v.color} ({v.qty}) +
                          </button>
                        ))}
                      </div>
                    </article>
                  ))}
              </section>

              <section>
                <h2>Cart</h2>
                {cart.map((c) => (
                  <div className="line" key={c.key}>
                    <span>
                      {c.name} · {c.size} · {c.color}
                      <small>{money(c.price * c.qty)}</small>
                    </span>
                    <div>
                      <button
                        className="secondary"
                        onClick={() => changeQty(c.key, -1)}
                      >
                        −
                      </button>{" "}
                      {c.qty}{" "}
                      <button
                        className="secondary"
                        onClick={() => changeQty(c.key, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}

                <label>
                  Customer phone
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>

                <label>
                  Customer name
                  <input
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                  />
                </label>

                <label>
                  Payment method
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                  >
                    {["Cash", "bKash", "Nagad", "Card", "Bank"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Discount (BDT)
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </label>

                <label>
                  Paid (blank = full)
                  <input
                    type="number"
                    min="0"
                    value={paid}
                    onChange={(e) => setPaid(e.target.value)}
                  />
                </label>

                <p>Subtotal: {money(subtotal)}</p>
                <h2>Total: {money(total)}</h2>
                <p>Due: {money(due)}</p>

                <button onClick={checkout}>Save sale & receipt</button>
              </section>
            </div>
          )}

          {tab === "Stock" && (
            <>
              <section>
                <h2>Add product</h2>
                <div className="fields">
                  {fields(product, setProduct, [
                    ["name", "Product name"],
                    ["brand", "Brand"],
                    ["sku", "Article / SKU"],
                    ["barcode", "Barcode"],
                    ["category", "Category"],
                    ["cost", "Cost price", "number"],
                    ["price", "Selling price", "number"],
                    ["size", "Size"],
                    ["color", "Colour"],
                    ["stock", "Opening pairs", "number"],
                  ])}
                </div>
                <button onClick={saveProduct}>Save product</button>
              </section>

              <h2>Inventory</h2>
              {list("products").map((p) => (
                <article key={p.id}>
                  <b>
                    {p.name} · {p.sku}
                  </b>
                  <small>
                    Cost {money(p.cost)} · Sell {money(p.price)}
                  </small>

                  {(p.variants || []).map((v) => (
                    <div className="line" key={v.id}>
                      {v.size} / {v.color} · {v.qty} pairs
                      <div>
                        <button
                          className="secondary"
                          onClick={() => adjust(p, v, -1)}
                        >
                          −
                        </button>{" "}
                        <button
                          className="secondary"
                          onClick={() => adjust(p, v, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    className="secondary"
                    onClick={() =>
                      setStockEdit({ pid: p.id, size: "", color: "", qty: "" })
                    }
                  >
                    Add size / colour
                  </button>

                  {stockEdit?.pid === p.id && (
                    <>
                      <div className="fields">
                        {fields(stockEdit, setStockEdit, [
                          ["size", "Size"],
                          ["color", "Colour"],
                          ["qty", "Pairs", "number"],
                        ])}
                      </div>
                      <button onClick={() => addVariant(p)}>Save variant</button>
                    </>
                  )}
                </article>
              ))}
            </>
          )}

          {tab === "Customers" && (
            <>
              {list("customers").map((c) => (
                <article key={c.id}>
                  <b>
                    {c.name} · {c.phone}
                  </b>
                  <p>
                    Due: {money(c.due)} · Total purchases: {money(c.totalSpent)}
                  </p>

                  {Number(c.due) > 0 && (
                    <>
                      <label>
                        Collection amount
                        <input
                          type="number"
                          value={form.cid === c.id ? form.amount || "" : ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              cid: c.id,
                              amount: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        Method
                        <select
                          value={form.method || "Cash"}
                          onChange={(e) =>
                            setForm({ ...form, method: e.target.value })
                          }
                        >
                          {["Cash", "bKash", "Nagad", "Bank"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        onClick={() =>
                          form.cid === c.id
                            ? collect(c)
                            : setMessage("Enter amount for this customer.")
                        }
                      >
                        Record collection
                      </button>
                    </>
                  )}
                </article>
              ))}

              <h2>Collections</h2>
              {list("payments").map((x) => (
                <p key={x.id}>
                  {x.day} · {x.phone} · {money(x.amount)}
                </p>
              ))}
            </>
          )}

          {tab === "Suppliers" && (
            <>
              <section>
                <div className="fields">
                  {fields(form, setForm, [
                    ["name", "Supplier name"],
                    ["phone", "Phone"],
                    ["note", "Notes"],
                  ])}
                </div>
                <button
                  onClick={() =>
                    form.name?.trim()
                      ? simpleSave("suppliers", form)
                      : setMessage("Name required.")
                  }
                >
                  Add supplier
                </button>
              </section>
              {list("suppliers").map((x) => (
                <article key={x.id}>
                  {x.name} · {x.phone} · {x.note}
                </article>
              ))}
            </>
          )}

          {tab === "Expenses" && (
            <>
              <section>
                <div className="fields">
                  {fields(form, setForm, [
                    ["title", "Expense title"],
                    ["amount", "Amount", "number"],
                    ["note", "Note"],
                  ])}
                </div>
                <button
                  onClick={() => {
                    try {
                      if (!form.title?.trim() || num(form.amount) <= 0) {
                        throw new Error("Title and amount required.");
                      }
                      simpleSave("expenses", {
                        title: form.title,
                        amount: num(form.amount),
                        note: form.note || "",
                      });
                    } catch (err) {
                      setMessage(err.message);
                    }
                  }}
                >
                  Save expense
                </button>
              </section>
              {list("expenses").map((x) => (
                <article key={x.id}>
                  {x.day} · {x.title} · {money(x.amount)}
                </article>
              ))}
            </>
          )}

          {tab === "Staff & Salary" && (
            <>
              <section>
                <div className="fields">
                  {fields(form, setForm, [
                    ["name", "Staff name"],
                    ["role", "Role"],
                  ])}
                </div>
                <button
                  onClick={() =>
                    form.name?.trim()
                      ? simpleSave("staff", {
                          name: form.name,
                          role: form.role || "Staff",
                        })
                      : setMessage("Name required.")
                  }
                >
                  Add staff
                </button>
              </section>

              <section>
                <h2>Record salary payment</h2>
                <label>
                  Staff
                  <select
                    value={form.staffId || ""}
                    onChange={(e) =>
                      setForm({ ...form, staffId: e.target.value })
                    }
                  >
                    <option value="">Select</option>
                    {list("staff").map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                {fields(form, setForm, [
                  ["amount", "Amount", "number"],
                  ["note", "Period / note"],
                ])}
                <button onClick={saveSalary}>Save salary</button>
              </section>

              {list("salaries").map((x) => (
                <article key={x.id}>
                  {x.day} ·{" "}
                  {list("staff").find((s) => s.id === x.staffId)?.name || "Staff"}{" "}
                  · {money(x.amount)} · {x.note}
                </article>
              ))}
            </>
          )}

          {tab === "Sales History" &&
            list("sales").map((s) => (
              <article key={s.id}>
                <b>
                  {s.receiptNo} · {money(s.total)}
                </b>
                <small>
                  {s.dateLabel} · {s.customer} · {s.phone}
                </small>
                <button className="secondary" onClick={() => setReceipt(s)}>
                  View receipt
                </button>
              </article>
            ))}

          {tab === "Reports" && (
            <>
              <label>
                Business date
                <input
                  type="date"
                  value={reportDay}
                  onChange={(e) => setReportDay(e.target.value)}
                />
              </label>

              <div className="metrics">
                {[
                  ["Sales", sum(report, "total")],
                  ["Gross profit", sum(report, "total") - sum(report, "cost")],
                  ["Expenses", sum(exps, "amount")],
                  ["Salary paid", sum(sals, "amount")],
                  [
                    "Profit after recorded expenses & salary",
                    sum(report, "total") -
                      sum(report, "cost") -
                      sum(exps, "amount") -
                      sum(sals, "amount"),
                  ],
                ].map(([label, value]) => (
                  <article key={label}>
                    {label}
                    <h2>{money(value)}</h2>
                  </article>
                ))}
              </div>
              <p>
                Profit uses recorded product cost at sale time; excludes
                unrecorded costs.
              </p>
            </>
          )}

          {tab === "Settings" && (
            <>
              <section>
                <h2>Receipt settings</h2>
                <div className="fields">
                  {fields(settings, setSettings, [
                    ["brand", "Brand"],
                    ["shop", "Shop name"],
                    ["address", "Address"],
                    ["tel", "Telephone"],
                    ["bkash", "bKash"],
                    ["policy", "Exchange policy"],
                    ["footer", "Footer"],
                  ])}
                </div>
                <label>
                  Paper width
                  <select
                    value={settings.width}
                    onChange={(e) =>
                      setSettings({ ...settings, width: e.target.value })
                    }
                  >
                    {["48", "58", "80"].map((w) => (
                      <option key={w} value={w}>
                        {w} mm
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={saveSettings}>Save settings</button>
              </section>

              <section>
                <h2>Export data</h2>
                <p>
                  Download a JSON snapshot of loaded business records. This is
                  not an automatic restore system.
                </p>
                <button onClick={exportData}>Download snapshot</button>
              </section>
            </>
          )}
        </fieldset>
      </main>

      {receipt && (
        <Receipt
          r={receipt}
          cfg={receipt.settings || settings}
          close={() => setReceipt(null)}
          notify={setMessage}
        />
      )}
    </>
  );
}

function Receipt({ r, cfg, close, notify }) {
  const text = [
    cfg.brand,
    cfg.shop,
    cfg.address,
    "Tel: " + cfg.tel,
    "bKash: " + cfg.bkash,
    "Receipt: " + r.receiptNo,
    "Date: " + r.dateLabel,
    ...(r.items || []).map(
      (x) =>
        `${x.name} | ${x.sku} | ${x.size} | ${x.color} | ${x.qty} pairs | ${money(
          x.price
        )}`
    ),
    "Total: " + money(r.total),
    "Paid: " + money(r.paid),
    "Due: " + money(r.due),
    cfg.policy,
    cfg.footer,
  ].join("\n");

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: r.receiptNo, text });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        notify("Receipt copied.");
      } else {
        notify("Sharing unavailable.");
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        notify("Sharing unavailable.");
      }
    }
  };

  return (
    <div className="overlay">
      <div
        className="receipt"
        style={{ "--paper": (Number(cfg.width) || 48) + "mm" }}
      >
        <div className="paper">
          <center>
            <b>{cfg.brand}</b>
            <h2>{cfg.shop}</h2>
            {cfg.address}
            <br />
            Tel: {cfg.tel}
            <br />
            bKash: {cfg.bkash}
          </center>
          <hr />
          <div>Receipt: {r.receiptNo}</div>
          <div>Date: {r.dateLabel}</div>
          {r.customer && <div>Customer: {r.customer}</div>}
          {r.phone && <div>Mobile: {r.phone}</div>}
          <hr />
          {(r.items || []).map((x, i) => (
            <div key={i}>
              <b>{x.name}</b>
              <div>Article No: {x.sku || "-"}</div>
              <div>Colour: {x.color}</div>
              <div>Size: {x.size}</div>
              <div>
                Quantity: {x.qty} {x.qty === 1 ? "Pair" : "Pairs"}
              </div>
              <div>Unit Price: {money(x.price)}</div>
              <hr />
            </div>
          ))}
          <div>Subtotal: {money(r.subtotal)}</div>
          <div>
            Discount: {money(r.discount)} (
            {r.subtotal ? Math.round((r.discount / r.subtotal) * 100) : 0}%)
          </div>
          <b>Total: {money(r.total)}</b>
          <div>Paid: {money(r.paid)}</div>
          <div>Due: {money(r.due)}</div>
          <div>Payment: {r.method}</div>
          <hr />
          <b>Exchange Policy</b>
          <div>{cfg.policy}</div>
          <hr />
          <center>{cfg.footer}</center>
        </div>

        <div className="receipt-actions">
          <button onClick={() => window.print()}>Print</button>
          <button onClick={share}>Share</button>
          <button onClick={close}>Done</button>
        </div>
      </div>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

export default App;
