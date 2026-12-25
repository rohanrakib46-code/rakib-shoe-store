import React, { useEffect, useMemo, useState } from "react";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";

const EMPTY_FORM = {
  name: "",
  brand: "Bata",
  category: "Men",
  size: "",
  color: "",
  barcode: "",
  costPrice: "",
  price: "",
  qty: "1",
  imageUrl: "",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [sales, setSales] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);

  // Billing / Customer / Receipt
  const [search, setSearch] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerTag, setCustomerTag] = useState("Permanent");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [lastReceipt, setLastReceipt] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        try {
          const res = await signInAnonymously(auth);
          setUser(res.user);
        } catch (e) {
          console.error(e);
        }
      } else {
        setUser(u);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const qShoes = query(collection(db, "shoes"), orderBy("createdAt", "desc"));
    const u1 = onSnapshot(qShoes, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const qSales = query(collection(db, "sales"), orderBy("soldAt", "desc"));
    const u2 = onSnapshot(qSales, (snap) => {
      setSales(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      u1();
      u2();
    };
  }, [user]);

  const notify = (t) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 2500);
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 320;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setForm((f) => ({ ...f, imageUrl: canvas.toDataURL("image/jpeg", 0.7) }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const addStock = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;
    await addDoc(collection(db, "shoes"), {
      name: form.name.trim(),
      brand: form.brand.trim() || "Generic",
      category: form.category,
      size: form.size.trim() || "-",
      color: form.color.trim() || "-",
      barcode: form.barcode.trim(),
      costPrice: Number(form.costPrice) || 0,
      price: Number(form.price) || 0,
      qty: Math.max(0, Number(form.qty) || 0),
      imageUrl: form.imageUrl || "",
      createdAt: serverTimestamp(),
    });
    setForm(EMPTY_FORM);
    notify("স্টকে যোগ হয়েছে");
  };

  const sellItem = async (item) => {
    const qty = Number(item.qty) || 0;
    if (qty <= 0) return notify("স্টক শেষ");
    const price = Number(item.price) || 0;
    const costPrice = Number(item.costPrice) || 0;
    const paid = paidAmount === "" ? price : Number(paidAmount) || 0;
    const due = Math.max(0, price - paid);

    await updateDoc(doc(db, "shoes", item.id), { qty: qty - 1 });
    const saleDoc = {
      itemId: item.id,
      name: item.name,
      brand: item.brand || "",
      size: item.size || "-",
      color: item.color || "-",
      barcode: item.barcode || "",
      price,
      costPrice,
      profit: price - costPrice,
      paid,
      due,
      paymentMethod,
      customerName: customerName.trim() || "Walk-in",
      customerPhone: customerPhone.trim() || "-",
      customerTag,
      soldAt: serverTimestamp(),
    };
    await addDoc(collection(db, "sales"), saleDoc);
    setLastReceipt({ ...saleDoc, time: new Date().toLocaleString() });
    setPaidAmount("");
    notify("বিক্রি ও রিসিট তৈরি হয়েছে");
  };

  const removeItem = async (id) => {
    await deleteDoc(doc(db, "shoes", id));
    notify("মুছে ফেলা হয়েছে");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        (i.name || "").toLowerCase().includes(q) ||
        (i.brand || "").toLowerCase().includes(q) ||
        (i.color || "").toLowerCase().includes(q) ||
        (i.size || "").toLowerCase().includes(q) ||
        (i.barcode || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const todayStats = useMemo(() => {
    const today = new Date().toDateString();
    const list = sales.filter((s) => {
      const d = s.soldAt?.toDate ? s.soldAt.toDate() : null;
      return d ? d.toDateString() === today : true;
    });
    return {
      count: list.length,
      total: list.reduce((a, b) => a + (Number(b.price) || 0), 0),
      profit: list.reduce((a, b) => a + (Number(b.profit) || 0), 0),
      due: list.reduce((a, b) => a + (Number(b.due) || 0), 0),
    };
  }, [sales]);

  return (
    <div style={{ maxWidth: 920, margin: "0 auto", padding: 16, fontFamily: "sans-serif" }}>
      <style>{`@media print { .no-print { display: none !important; } .receipt { width: 58mm; font-size: 11px; } }`}</style>

      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div>
          <h1 style={{ margin: 0 }}>Rakib Shoe Store</h1>
          <small style={{ color: "#059669" }}>● Live Stock, Barcode, Profit & Receipt</small>
        </div>
        {msg && <span style={{ background: "#ecfdf5", color: "#065f46", padding: "6px 12px", borderRadius: 8 }}>{msg}</span>}
      </div>

      {/* Daily Summary */}
      <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginTop: 14 }}>
        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12 }}>আজকের বিক্রি: <b>{todayStats.count}</b></div>
        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12 }}>মোট টাকা: <b>৳{todayStats.total}</b></div>
        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12 }}>প্রফিট: <b>৳{todayStats.profit}</b></div>
        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12 }}>আজকের বাকি: <b>৳{todayStats.due}</b></div>
      </div>

      {/* Customer & Payment */}
      <div className="no-print" style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, marginTop: 14, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        <input placeholder="কাস্টমারের নাম" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
        <input placeholder="ফোন নম্বর" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
        <select value={customerTag} onChange={(e) => setCustomerTag(e.target.value)}>
          <option value="Permanent">Permanent</option>
          <option value="Trusted">Trusted</option>
          <option value="VIP">VIP</option>
        </select>
        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
          <option value="Cash">Cash</option>
          <option value="bKash/Nagad">bKash/Nagad</option>
          <option value="Card">Card</option>
          <option value="Due">Due</option>
        </select>
        <input type="number" placeholder="জমা টাকা (খালি রাখলে ফুল)" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
      </div>

      {/* Add Stock */}
      <form onSubmit={addStock} className="no-print" style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, marginTop: 14, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
        <input required placeholder="জুতার নাম" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder="ব্র্যান্ড" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          <option>Men</option><option>Women</option><option>Kids</option><option>Bags</option>
        </select>
        <input placeholder="সাইজ (41)" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} />
        <input placeholder="কালার (Black)" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
        <input placeholder="বারকোড / SKU (স্ক্যান করুন)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
        <input type="number" placeholder="কস্ট প্রাইস ৳" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
        <input required type="number" placeholder="বিক্রি দাম ৳" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <input required type="number" min="0" placeholder="জোড়া" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
        <input type="file" accept="image/*" onChange={handleImageFile} />
        <button type="submit" style={{ gridColumn: "1 / -1", background: "#111", color: "#fff", padding: 10, borderRadius: 8 }}>স্টকে যোগ করুন</button>
      </form>

      {/* Search / Barcode Lookup */}
      <div className="no-print" style={{ marginTop: 14 }}>
        <input
          style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #111" }}
          placeholder="বারকোড স্ক্যান করুন বা নাম / কালার / সাইজ লিখে খুঁজুন..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Stock List */}
      <div className="no-print" style={{ marginTop: 14, display: "grid", gap: 10 }}>
        {filtered.map((item) => (
          <div key={item.id} style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              {item.imageUrl && <img src={item.imageUrl} alt={item.name} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }} />}
              <div>
                <b>{item.name}</b> <small>({item.brand} • {item.category})</small>
                <div style={{ fontSize: 13, color: "#555" }}>
                  সাইজ: <b>{item.size}</b> | কালার: <b>{item.color}</b> | স্টক: <b>{item.qty}</b> | দাম: <b>৳{item.price}</b> (কস্ট: ৳{item.costPrice || 0})
                  {item.barcode ? ` | BC: ${item.barcode}` : ""}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => sellItem(item)} style={{ background: "#059669", color: "#fff", border: 0, padding: "8px 12px", borderRadius: 8 }}>বিক্রি ও রিসিট</button>
              <button onClick={() => removeItem(item.id)} style={{ background: "#dc2626", color: "#fff", border: 0, padding: "8px 10px", borderRadius: 8 }}>মুছুন</button>
            </div>
          </div>
        ))}
      </div>

      {/* 58mm Receipt */}
      {lastReceipt && (
        <div className="receipt" style={{ border: "1px dashed #111", padding: 12, marginTop: 18, background: "#fff" }}>
          <div style={{ textAlign: "center" }}>
            <b>Rakib Shoe Store</b><br />
            <small>{lastReceipt.time}</small>
          </div>
          <hr />
          <div>কাস্টমার: {lastReceipt.customerName} ({lastReceipt.customerTag})</div>
          <div>ফোন: {lastReceipt.customerPhone}</div>
          <div>আইটেম: {lastReceipt.name} ({lastReceipt.size} / {lastReceipt.color})</div>
          <div>পেমেন্ট: {lastReceipt.paymentMethod}</div>
          <div>মোট: ৳{lastReceipt.price} | জমা: ৳{lastReceipt.paid} | বাকি: ৳{lastReceipt.due}</div>
          <button className="no-print" onClick={() => window.print()} style={{ marginTop: 10, width: "100%", padding: 8 }}>৫৮মিমি রিসিট প্রিন্ট</button>
        </div>
      )}
    </div>
  );
}
