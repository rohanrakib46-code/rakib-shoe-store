import { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, doc, getDocs, runTransaction, serverTimestamp } from "firebase/firestore";
import { adminEmail, auth, db } from "./firebase";

const money = (n) => `৳${Number(n || 0).toLocaleString("en-BD")}`;

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState(adminEmail || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState("pos");
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [form, setForm] = useState({
    name: "",
    size: "42",
    color: "Black",
    price: "",
    cost: "",
    stock: "5",
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        setUser(u);
        setReady(true);
      },
      (err) => {
        setError(err?.code || err?.message || "Auth error");
        setReady(true);
      }
    );
    return () => unsub();
  }, []);

  async function loadItems() {
    try {
      const snap = await getDocs(collection(db, "items"));
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      setError(err?.code || err?.message || "Failed to load items");
    }
  }

  useEffect(() => {
    if (user) loadItems();
  }, [user]);

  async function login(e) {
    e.preventDefault();
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(err?.code || err?.message || "Login failed");
    }
  }

  async function addItem(e) {
    e.preventDefault();
    setError("");
    try {
      await addDoc(collection(db, "items"), {
        name: form.name.trim(),
        size: form.size.trim(),
        color: form.color.trim(),
        price: Number(form.price) || 0,
        cost: Number(form.cost) || 0,
        stock: Math.max(0, parseInt(form.stock, 10) || 0),
        createdAt: serverTimestamp(),
      });
      setForm({ name: "", size: "42", color: "Black", price: "", cost: "", stock: "5" });
      await loadItems();
    } catch (err) {
      setError(err?.code || err?.message || "Failed to save item");
    }
  }

  function addToCart(item) {
    if ((item.stock || 0) <= 0) return;
    setCart((prev) => {
      const found = prev.find((x) => x.id === item.id);
      if (found) {
        return found.qty < item.stock
          ? prev.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x))
          : prev;
      }
      return [...prev, { ...item, qty: 1 }];
    });
  }

  async function checkout() {
    if (!cart.length) return;
    setError("");
    try {
      const total = cart.reduce((s, x) => s + Number(x.price || 0) * x.qty, 0);
      await runTransaction(db, async (tx) => {
        const refs = cart.map((x) => doc(db, "items", x.id));
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));
        snaps.forEach((snap, i) => {
          const cur = Number(snap.data()?.stock || 0);
          if (cur < cart[i].qty) throw new Error("Stock not enough");
          tx.update(refs[i], { stock: cur - cart[i].qty });
        });
        tx.set(doc(collection(db, "invoices")), {
          cashier: user.email,
          total,
          items: cart.map(({ id, name, size, color, qty, price }) => ({
            id,
            name,
            size,
            color,
            qty,
            price,
          })),
          createdAt: serverTimestamp(),
        });
      });
      setCart([]);
      await loadItems();
      window.print();
    } catch (err) {
      setError(err?.message || "Checkout failed");
    }
  }

  if (!ready) return <div style={{ padding: 24 }}>Loading...</div>;

  if (!user) {
    return (
      <form onSubmit={login} style={{ maxWidth: 360, margin: "60px auto", padding: 20, display: "grid", gap: 10 }}>
        <h2>Rakib Shoe POS</h2>
        {error && <div style={{ color: "#b91c1c", fontSize: 13 }}>{error}</div>}
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
        <button type="submit">Sign In</button>
      </form>
    );
  }

  const total = cart.reduce((s, x) => s + Number(x.price || 0) * x.qty, 0);

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 16, fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <strong>Rakib Shoe POS — {user.email}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setTab("pos")}>POS</button>
          <button onClick={() => setTab("stock")}>Stock</button>
          <button onClick={() => signOut(auth)}>Logout</button>
        </div>
      </div>

      {error && <div style={{ color: "#b91c1c", marginTop: 10, fontSize: 13 }}>{error}</div>}

      {tab === "stock" ? (
        <form onSubmit={addItem} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8, marginTop: 16 }}>
          <input placeholder="Model" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="Size" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} required />
          <input placeholder="Color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} required />
          <input type="number" placeholder="Cost" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} required />
          <input type="number" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          <input type="number" placeholder="Pairs" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
          <button type="submit">Save</button>
        </form>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginTop: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))", gap: 8 }}>
            {items.map((it) => (
              <button key={it.id} onClick={() => addToCart(it)} style={{ textAlign: "left", padding: 10 }}>
                <div><b>{it.name}</b></div>
                <small>{it.size} / {it.color} • Stk {it.stock}</small>
                <div>{money(it.price)}</div>
              </button>
            ))}
          </div>
          <div style={{ border: "1px solid #ddd", padding: 12 }}>
            <h3>Bill</h3>
            {cart.map((c) => (
              <div key={c.id}>{c.name} × {c.qty} = {money(c.price * c.qty)}</div>
            ))}
            <hr />
            <div>Total: <b>{money(total)}</b></div>
            <button disabled={!cart.length} onClick={checkout} style={{ marginTop: 8, width: "100%" }}>
              Checkout & Print
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
