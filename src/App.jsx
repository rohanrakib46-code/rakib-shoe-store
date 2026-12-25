import { useEffect, useMemo, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { adminEmail, auth, bypassAuth, configured, db } from "./firebase";

const T = {
  bn: {
    title: "Rakib Shoe POS",
    sub: "চট্টগ্রাম • জুতার দোকান ম্যানেজমেন্ট",
    dashboard: "ড্যাশবোর্ড",
    pos: "POS বিলিং",
    inventory: "ইনভেন্টরি",
    dues: "বাকি ও আদায়",
    expenses: "খরচ ও ক্যাশ",
    logs: "অডিট লগ",
    sales: "আজকের বিক্রি",
    profit: "গ্রস প্রফিট",
    stockPairs: "মোট স্টক (জোড়া)",
    dueTotal: "মোট বাকি",
    addProduct: "নতুন জুতা / ভ্যারিয়েন্ট যোগ করুন",
    checkout: "বিক্রি সম্পন্ন ও রিসিট",
    print: "রিসিট প্রিন্ট",
    logout: "লগআউট",
  },
  en: {
    title: "Rakib Shoe POS",
    sub: "Chattogram • Footwear Business System",
    dashboard: "Dashboard",
    pos: "POS Billing",
    inventory: "Inventory",
    dues: "Due Collection",
    expenses: "Expenses & Cash",
    logs: "Audit Logs",
    sales: "Today's Sales",
    profit: "Gross Profit",
    stockPairs: "Stock (Pairs)",
    dueTotal: "Total Dues",
    addProduct: "Add Shoe / Variant",
    checkout: "Complete Sale & Receipt",
    print: "Print Receipt",
    logout: "Sign Out",
  },
};

const money = (n) => `৳${Number(n || 0).toLocaleString("en-BD")}`;

export default function App() {
  const [lang, setLang] = useState("bn");
  const t = T[lang];

  const [user, setUser] = useState(bypassAuth ? { email: adminEmail } : null);
  const [authLoading, setAuthLoading] = useState(!bypassAuth);
  const [email, setEmail] = useState(adminEmail || "");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState("dashboard");
  const [toast, setToast] = useState("");
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [logs, setLogs] = useState([]);

  // POS Cart
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState("Walk-in");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paidAmount, setPaidAmount] = useState("");
  const [discount, setDiscount] = useState(0);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [busy, setBusy] = useState(false);

  // New Product Form (Model + Size + Color + Cost + Price + Stock)
  const [form, setForm] = useState({
    name: "",
    brand: "Bata",
    model: "",
    size: "42",
    color: "Black",
    sku: "",
    cost: "",
    price: "",
    stock: "10",
  });

  // Expense Form
  const [expForm, setExpForm] = useState({
    category: "Shop rent",
    amount: "",
    method: "Cash",
    note: "",
  });

  useEffect(() => {
    if (bypassAuth || !auth) {
      setUser({ email: adminEmail });
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setAuthLoading(false);
      },
      (err) => {
        setAuthError(err?.code || err?.message || "Auth error");
        setAuthLoading(false);
      }
    );
    return () => unsub();
  }, []);

  async function loadAll() {
    if (!configured || !db || !user) return;
    try {
      const [pSnap, sSnap, eSnap, lSnap] = await Promise.all([
        getDocs(query(collection(db, "products"), limit(200))),
        getDocs(query(collection(db, "sales"), orderBy("createdAt", "desc"), limit(100))),
        getDocs(query(collection(db, "expenses"), orderBy("createdAt", "desc"), limit(100))),
        getDocs(query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(100))),
      ]);
      setProducts(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setSales(sSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setExpenses(eSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLogs(lSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      setToast(`DB Load Error: ${err?.code || err?.message}`);
    }
  }

  useEffect(() => {
    loadAll();
  }, [user]);

  async function writeAudit(action, entityId, metadata = {}) {
    if (!db || !user) return;
    await addDoc(collection(db, "audit_logs"), {
      actor: user.email || adminEmail,
      action,
      entityId,
      metadata,
      createdAt: serverTimestamp(),
    });
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(`${err?.code || "auth/error"}: ${err?.message}`);
    }
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    if (!db || busy) return;
    setBusy(true);
    try {
      const sku =
        form.sku.trim() ||
        `${form.brand.slice(0, 3).toUpperCase()}-${form.size}-${form.color.slice(0, 2).toUpperCase()}-${Date.now().toString().slice(-4)}`;
      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        model: form.model.trim(),
        size: form.size.trim(),
        color: form.color.trim(),
        sku,
        cost: Number(form.cost) || 0,
        price: Number(form.price) || 0,
        stock: Math.max(0, parseInt(form.stock, 10) || 0),
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, "products"), payload);
      await writeAudit("PRODUCT_CREATE", ref.id, { sku, stock: payload.stock });
      setForm({ name: "", brand: "Bata", model: "", size: "42", color: "Black", sku: "", cost: "", price: "", stock: "10" });
      setToast("প্রোডাক্ট সংরক্ষিত হয়েছে");
      await loadAll();
    } catch (err) {
      setToast(`Error: ${err?.message}`);
    } finally {
      setBusy(false);
    }
  }

  function addToCart(p) {
    if ((p.stock || 0) <= 0) {
      setToast("স্টক শেষ");
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.id === p.id);
      if (existing) {
        if (existing.qty >= p.stock) return prev;
        return prev.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...p, qty: 1 }];
    });
  }

  const subtotal = useMemo(() => cart.reduce((s, i) => s + Number(i.price || 0) * i.qty, 0), [cart]);
  const netTotal = Math.max(0, subtotal - (Number(discount) || 0));

  async function handleCheckout() {
    if (!db || cart.length === 0 || busy) return;
    if (paymentMethod === "Due" && !customerPhone.trim()) {
      setToast("বাকি বিক্রিতে কাস্টমারের ফোন নম্বর আবশ্যক");
      return;
    }
    setBusy(true);
    try {
      const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
      const paid = paidAmount === "" ? (paymentMethod === "Due" ? 0 : netTotal) : Math.max(0, Number(paidAmount) || 0);
      const due = Math.max(0, netTotal - paid);

      let cogs = 0;
      const saleResult = await runTransaction(db, async (tx) => {
        const refs = cart.map((item) => doc(db, "products", item.id));
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));

        snaps.forEach((snap, idx) => {
          if (!snap.exists()) throw new Error("Product missing");
          const currentStock = Number(snap.data().stock || 0);
          const need = cart[idx].qty;
          if (currentStock < need) throw new Error(`Insufficient stock for ${cart[idx].name}`);
          cogs += Number(snap.data().cost || 0) * need;
          tx.update(refs[idx], { stock: currentStock - need });
        });

        const saleRef = doc(collection(db, "sales"));
        const record = {
          invoiceNo,
          cashier: user?.email || adminEmail,
          customerName: customerName.trim() || "Walk-in",
          customerPhone: customerPhone.trim(),
          paymentMethod,
          subtotal,
          discount: Number(discount) || 0,
          total: netTotal,
          paid,
          due,
          cogs,
          grossProfit: netTotal - cogs,
          items: cart.map((i) => ({
            id: i.id,
            sku: i.sku,
            name: i.name,
            size: i.size,
            color: i.color,
            qty: i.qty,
            price: i.price,
            cost: i.cost,
          })),
          createdAt: serverTimestamp(),
        };
        tx.set(saleRef, record);
        return { id: saleRef.id, ...record, createdAtText: new Date().toLocaleString("en-BD") };
      });

      await writeAudit("SALE_COMPLETE", saleResult.id, { invoiceNo, total: netTotal, due });
      setLastReceipt(saleResult);
      setCart([]);
      setDiscount(0);
      setPaidAmount("");
      setToast(`ইনভয়েস ${invoiceNo} সম্পন্ন`);
      await loadAll();
    } catch (err) {
      setToast(`Sale failed: ${err?.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    if (!db || busy) return;
    setBusy(true);
    try {
      const amt = Number(expForm.amount) || 0;
      const ref = await addDoc(collection(db, "expenses"), {
        ...expForm,
        amount: amt,
        actor: user?.email || adminEmail,
        createdAt: serverTimestamp(),
      });
      await writeAudit("EXPENSE_CREATE", ref.id, { category: expForm.category, amount: amt });
      setExpForm({ category: "Shop rent", amount: "", method: "Cash", note: "" });
      setToast("খরচ যুক্ত হয়েছে");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleCollectDue(sale) {
    if (!db || sale.due <= 0 || busy) return;
    const raw = window.prompt(`Collect due for ${sale.invoiceNo} (Due: ${sale.due})`, String(sale.due));
    const amt = Number(raw);
    if (!amt || amt <= 0 || amt > sale.due) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "sales", sale.id), {
        paid: Number(sale.paid || 0) + amt,
        due: Number(sale.due || 0) - amt,
      });
      await writeAudit("DUE_COLLECT", sale.id, { invoiceNo: sale.invoiceNo, collected: amt });
      setToast("বাকি আদায় রেকর্ড হয়েছে");
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  const stats = useMemo(() => {
    const todayStr = new Date().toDateString();
    const todaySalesList = sales.filter((s) => s.createdAt?.toDate?.().toDateString() === todayStr);
    const todaySales = todaySalesList.reduce((a, b) => a + Number(b.total || 0), 0);
    const todayProfit = todaySalesList.reduce((a, b) => a + Number(b.grossProfit || 0), 0);
    const stockPairs = products.reduce((a, b) => a + Number(b.stock || 0), 0);
    const dueTotal = sales.reduce((a, b) => a + Number(b.due || 0), 0);
    const expenseTotal = expenses.reduce((a, b) => a + Number(b.amount || 0), 0);
    return { todaySales, todayProfit, stockPairs, dueTotal, expenseTotal };
  }, [sales, products, expenses]);

  if (authLoading) return <div className="p-6">Loading...</div>;

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white rounded-xl shadow p-6 space-y-3 border-t-4 border-emerald-600">
          <h1 className="text-xl font-bold text-slate-900">{t.title}</h1>
          <p className="text-xs text-slate-500">{t.sub}</p>
          {authError && <div className="p-2 text-xs bg-red-50 text-red-700 rounded">{authError}</div>}
          <input className="w-full border rounded p-2 text-sm" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
          <input className="w-full border rounded p-2 text-sm" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
          <button className="w-full bg-slate-900 text-white py-2 rounded font-semibold">Sign In</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <style>{`@media print { .no-print { display: none !important; } .receipt-box { width: 58mm; margin: 0 auto; font-size: 11px; } }`}</style>

      <header className="no-print sticky top-0 z-20 bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-emerald-400">{t.title}</div>
          <div className="text-xs text-slate-300">{user.email}</div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLang(lang === "bn" ? "en" : "bn")} className="px-2.5 py-1 text-xs rounded bg-slate-800 border border-slate-700">
            {lang === "bn" ? "EN" : "বাংলা"}
          </button>
          <button onClick={() => signOut(auth)} className="px-2.5 py-1 text-xs rounded bg-emerald-600 font-semibold">
            {t.logout}
          </button>
        </div>
      </header>

      <nav className="no-print bg-white border-b px-3 py-2 flex gap-1.5 overflow-x-auto">
        {[
          ["dashboard", t.dashboard],
          ["pos", t.pos],
          ["inventory", t.inventory],
          ["dues", t.dues],
          ["expenses", t.expenses],
          ["logs", t.logs],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap font-medium ${
              tab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {toast && (
        <div className="no-print mx-4 mt-3 px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast("")}>×</button>
        </div>
      )}

      <main className="max-w-6xl mx-auto p-4 space-y-4">
        {tab === "dashboard" && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">{t.sales}</div><div className="text-xl font-bold text-slate-900">{money(stats.todaySales)}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">{t.profit}</div><div className="text-xl font-bold text-emerald-600">{money(stats.todayProfit)}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">{t.stockPairs}</div><div className="text-xl font-bold">{stats.stockPairs}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">{t.dueTotal}</div><div className="text-xl font-bold text-amber-600">{money(stats.dueTotal)}</div></div>
          </div>
        )}

        {tab === "pos" && (
          <div className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {products.map((p) => (
                <button key={p.id} onClick={() => addToCart(p)} className="text-left bg-white p-3 rounded-xl border hover:border-emerald-500">
                  <div className="font-semibold text-sm">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.brand} • {p.size} • {p.color}</div>
                  <div className="mt-2 flex justify-between text-sm font-bold">
                    <span className="text-emerald-700">{money(p.price)}</span>
                    <span className="text-xs text-slate-500">Stk: {p.stock}</span>
                  </div>
                </button>
              ))}
            </div>

            <div className="bg-white p-4 rounded-xl border space-y-2.5">
              <div className="font-bold">Cart ({cart.length})</div>
              {cart.map((i) => (
                <div key={i.id} className="flex justify-between text-xs border-b pb-1">
                  <span>{i.name} ({i.size}/{i.color}) × {i.qty}</span>
                  <span>{money(i.price * i.qty)}</span>
                </div>
              ))}
              <input className="w-full border rounded p-1.5 text-sm" placeholder="Customer Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              <input className="w-full border rounded p-1.5 text-sm" placeholder="Phone (required for Due)" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <select className="border rounded p-1.5 text-sm" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  {["Cash", "bKash", "Nagad", "Card", "Bank", "Due"].map((m) => <option key={m}>{m}</option>)}
                </select>
                <input className="border rounded p-1.5 text-sm" type="number" placeholder="Discount ৳" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </div>
              <input className="w-full border rounded p-1.5 text-sm" type="number" placeholder={`Paid (Default ${netTotal})`} value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
              <div className="text-sm font-bold flex justify-between"><span>Net Total</span><span>{money(netTotal)}</span></div>
              <button disabled={busy || !cart.length} onClick={handleCheckout} className="w-full bg-emerald-600 text-white py-2 rounded-lg font-semibold disabled:opacity-50">
                {t.checkout}
              </button>
            </div>
          </div>
        )}

        {tab === "inventory" && (
          <div className="space-y-4">
            <form onSubmit={handleAddProduct} className="bg-white p-4 rounded-xl border grid grid-cols-2 md:grid-cols-5 gap-2">
              <input className="border rounded p-2 text-sm" placeholder="Shoe Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              <input className="border rounded p-2 text-sm" placeholder="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required />
              <input className="border rounded p-2 text-sm" placeholder="Size (e.g. 42)" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} required />
              <input className="border rounded p-2 text-sm" placeholder="Color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} required />
              <input className="border rounded p-2 text-sm" type="number" placeholder="Cost ৳" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} required />
              <input className="border rounded p-2 text-sm" type="number" placeholder="Sell Price ৳" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              <input className="border rounded p-2 text-sm" type="number" placeholder="Pairs" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
              <input className="border rounded p-2 text-sm" placeholder="SKU/Barcode (opt)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              <button disabled={busy} className="md:col-span-2 bg-slate-900 text-white rounded p-2 text-sm font-semibold">{t.addProduct}</button>
            </form>

            <div className="bg-white rounded-xl border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-left">
                  <tr><th className="p-2">SKU</th><th className="p-2">Name</th><th className="p-2">Size/Color</th><th className="p-2">Cost</th><th className="p-2">Price</th><th className="p-2">Stock</th></tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="p-2 text-xs">{p.sku}</td>
                      <td className="p-2">{p.name}</td>
                      <td className="p-2">{p.size} / {p.color}</td>
                      <td className="p-2">{money(p.cost)}</td>
                      <td className="p-2">{money(p.price)}</td>
                      <td className="p-2 font-bold">{p.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "dues" && (
          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-left">
                <tr><th className="p-2">Invoice</th><th className="p-2">Customer</th><th className="p-2">Total</th><th className="p-2">Paid</th><th className="p-2">Due</th><th className="p-2">Action</th></tr>
              </thead>
              <tbody>
                {sales.filter((s) => Number(s.due || 0) > 0).map((s) => (
                  <tr key={s.id} className="border-t">
                    <td className="p-2">{s.invoiceNo}</td>
                    <td className="p-2">{s.customerName} ({s.customerPhone})</td>
                    <td className="p-2">{money(s.total)}</td>
                    <td className="p-2">{money(s.paid)}</td>
                    <td className="p-2 font-bold text-amber-700">{money(s.due)}</td>
                    <td className="p-2"><button onClick={() => handleCollectDue(s)} className="px-2 py-1 rounded bg-emerald-600 text-white text-xs">Collect</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "expenses" && (
          <div className="space-y-3">
            <form onSubmit={handleAddExpense} className="bg-white p-4 rounded-xl border grid grid-cols-2 md:grid-cols-4 gap-2">
              <select className="border rounded p-2 text-sm" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
                {["Shop rent", "Electricity", "Transport", "Packaging", "Food and refreshments", "Other"].map((c) => <option key={c}>{c}</option>)}
              </select>
              <input className="border rounded p-2 text-sm" type="number" placeholder="Amount ৳" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} required />
              <input className="border rounded p-2 text-sm" placeholder="Note" value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} />
              <button className="bg-slate-900 text-white rounded p-2 text-sm font-semibold">Add Expense</button>
            </form>
            <div className="bg-white p-4 rounded-xl border text-sm">Total Expenses: <b>{money(stats.expenseTotal)}</b></div>
          </div>
        )}

        {tab === "logs" && (
          <div className="bg-white rounded-xl border p-4 space-y-2 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="border-b pb-1.5 flex justify-between gap-2">
                <span><b>{l.action}</b> • {l.actor} • {l.entityId}</span>
                <span className="text-slate-500">{JSON.stringify(l.metadata)}</span>
              </div>
            ))}
          </div>
        )}

        {lastReceipt && (
          <div className="receipt-box bg-white p-4 rounded-xl border max-w-sm">
            <div className="text-center font-bold">{t.title}</div>
            <div className="text-center text-xs text-slate-500">Chattogram • {lastReceipt.invoiceNo}</div>
            <div className="text-xs mt-2">Customer: {lastReceipt.customerName}</div>
            <hr className="my-2" />
            {lastReceipt.items?.map((i, idx) => (
              <div key={idx} className="flex justify-between text-xs">
                <span>{i.name} ({i.size}/{i.color}) × {i.qty}</span>
                <span>{money(i.price * i.qty)}</span>
              </div>
            ))}
            <hr className="my-2" />
            <div className="flex justify-between text-xs font-bold"><span>Total</span><span>{money(lastReceipt.total)}</span></div>
            <div className="flex justify-between text-xs"><span>Paid / Due</span><span>{money(lastReceipt.paid)} / {money(lastReceipt.due)}</span></div>
            <button onClick={() => window.print()} className="no-print mt-3 w-full bg-slate-900 text-white py-1.5 rounded text-xs">
              {t.print}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
