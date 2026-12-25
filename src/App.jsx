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

const fmtBDT = (n) => `৳${Number(n || 0).toLocaleString("en-BD")}`;

const EMPTY_PRODUCT = {
  brand: "Bata",
  name: "",
  category: "Men",
  sku: "",
  barcode: "",
  costPrice: "",
  sellPrice: "",
  imageUrl: "",
  variants: [{ size: "41", color: "Black", qty: 5 }],
};

const SEED_PRODUCTS = [
  {
    brand: "Bata",
    name: "Comfit Formal Loafer",
    category: "Men",
    sku: "BTA-LF-41",
    barcode: "8941001041",
    costPrice: 1850,
    sellPrice: 2990,
    imageUrl: "",
    variants: [
      { size: "40", color: "Black", qty: 4 },
      { size: "41", color: "Black", qty: 7 },
      { size: "42", color: "Brown", qty: 3 },
    ],
  },
  {
    brand: "Apex",
    name: "Sprint Cushion Sneaker",
    category: "Men",
    sku: "APX-SN-42",
    barcode: "8941002042",
    costPrice: 2200,
    sellPrice: 3650,
    imageUrl: "",
    variants: [
      { size: "41", color: "Navy", qty: 5 },
      { size: "42", color: "White/Grey", qty: 2 },
    ],
  },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("pos"); // pos | inventory | customers | reports
  const [paperSize, setPaperSize] = useState("58mm"); // 58mm | 80mm

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");

  // Cart & Billing
  const [cart, setCart] = useState([]);
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerTag, setCustomerTag] = useState("Permanent");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paidInput, setPaidInput] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [lastReceipt, setLastReceipt] = useState(null);

  // Add Product Form
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [vSize, setVSize] = useState("41");
  const [vColor, setVColor] = useState("Black");
  const [vQty, setVQty] = useState("3");

  // Expense Form
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");

  const [toast, setToast] = useState("");

  const notify = (t) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        try {
          const res = await signInAnonymously(auth);
          setUser(res.user);
        } catch (err) {
          console.error(err);
        }
      } else {
        setUser(u);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const u1 = onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (s) => {
      const list = s.docs.map((d) => ({ id: d.id, variants: [], ...d.data() }));
      setProducts(list);
    });
    const u2 = onSnapshot(query(collection(db, "sales"), orderBy("createdAt", "desc")), (s) => {
      setSales(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const u3 = onSnapshot(collection(db, "customers"), (s) => {
      setCustomers(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const u4 = onSnapshot(query(collection(db, "expenses"), orderBy("createdAt", "desc")), (s) => {
      setExpenses(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [user]);

  const seedDemoProducts = async () => {
    for (const item of SEED_PRODUCTS) {
      await addDoc(collection(db, "products"), { ...item, createdAt: serverTimestamp() });
    }
    notify("ডেমো জুতা স্টকে যুক্ত হয়েছে");
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 360 / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setForm((f) => ({ ...f, imageUrl: canvas.toDataURL("image/jpeg", 0.72) }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const addVariantToDraft = () => {
    if (!vSize.trim() || !vColor.trim()) return;
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { size: vSize.trim(), color: vColor.trim(), qty: Math.max(0, Number(vQty) || 0) }],
    }));
  };

  const createProduct = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sellPrice) return;
    await addDoc(collection(db, "products"), {
      brand: form.brand.trim() || "Generic",
      name: form.name.trim(),
      category: form.category,
      sku: form.sku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
      barcode: form.barcode.trim(),
      costPrice: Number(form.costPrice) || 0,
      sellPrice: Number(form.sellPrice) || 0,
      imageUrl: form.imageUrl || "",
      variants: form.variants.length ? form.variants : [{ size: "41", color: "Black", qty: 1 }],
      createdAt: serverTimestamp(),
    });
    setForm(EMPTY_PRODUCT);
    notify("নতুন মডেল ও সাইজ-কালার স্টক সেভ হয়েছে");
  };

  const adjustVariantQty = async (product, vIndex, delta) => {
    const nextVariants = (product.variants || []).map((v, i) =>
      i === vIndex ? { ...v, qty: Math.max(0, (Number(v.qty) || 0) + delta) } : v
    );
    await updateDoc(doc(db, "products", product.id), { variants: nextVariants });
  };

  const deleteProduct = async (id) => {
    await deleteDoc(doc(db, "products", id));
    notify("মডেল মুছে ফেলা হয়েছে");
  };

  const addToCart = (product, variant, vIndex) => {
    if ((Number(variant.qty) || 0) <= 0) return notify("এই সাইজ-কালারের স্টক শেষ");
    const key = `${product.id}__${vIndex}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx > -1) {
        const cur = prev[idx];
        if (cur.qty + 1 > variant.qty) {
          notify(`সর্বোচ্চ ${variant.qty} জোড়া স্টকে আছে`);
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...cur, qty: cur.qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          vIndex,
          brand: product.brand,
          name: product.name,
          size: variant.size,
          color: variant.color,
          maxQty: Number(variant.qty) || 0,
          costPrice: Number(product.costPrice) || 0,
          sellPrice: Number(product.sellPrice) || 0,
          qty: 1,
        },
      ];
    });
  };

  // Auto-fill existing customer by phone
  const handlePhoneLookup = (phoneVal) => {
    setCustomerPhone(phoneVal);
    const found = customers.find((c) => (c.phone || "").replace(/\s+/g, "") === phoneVal.replace(/\s+/g, ""));
    if (found) {
      setCustomerName(found.name || "");
      setCustomerTag(found.tag || "Permanent");
    }
  };

  const subtotal = useMemo(() => cart.reduce((s, c) => s + c.sellPrice * c.qty, 0), [cart]);
  const discount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const grandTotal = Math.max(0, subtotal - discount);
  const paidAmount = paidInput === "" ? grandTotal : Math.max(0, Number(paidInput) || 0);
  const dueAmount = Math.max(0, grandTotal - paidAmount);

  const checkoutSale = async () => {
    if (cart.length === 0) return notify("কার্টে কোনো জুতা নেই");

    // 1) Deduct stock per variant
    const grouped = new Map();
    for (const c of cart) {
      const arr = grouped.get(c.productId) || [];
      arr.push(c);
      grouped.set(c.productId, arr);
    }

    for (const [productId, list] of grouped.entries()) {
      const prod = products.find((p) => p.id === productId);
      if (!prod) continue;
      const nextVariants = (prod.variants || []).map((v, i) => {
        const hit = list.find((x) => x.vIndex === i);
        return hit ? { ...v, qty: Math.max(0, (Number(v.qty) || 0) - hit.qty) } : v;
      });
      await updateDoc(doc(db, "products", productId), { variants: nextVariants });
    }

    // 2) Compute profit
    const totalCost = cart.reduce((s, c) => s + c.costPrice * c.qty, 0);
    const grossProfit = grandTotal - totalCost;
    const invoiceNo = `RSS-${Date.now().toString().slice(-6)}`;

    const salePayload = {
      invoiceNo,
      items: cart.map(({ key, maxQty, ...rest }) => rest),
      subtotal,
      discount,
      total: grandTotal,
      paid: Math.min(grandTotal, paidAmount),
      due: dueAmount,
      profit: grossProfit,
      paymentMethod,
      customerName: customerName.trim() || "Walk-in Customer",
      customerPhone: customerPhone.trim() || "-",
      customerTag,
      createdAt: serverTimestamp(),
    };

    await addDoc(collection(db, "sales"), salePayload);

    // 3) Upsert customer ledger
    const cleanPhone = (customerPhone || "").trim();
    if (cleanPhone) {
      const existing = customers.find((c) => (c.phone || "").trim() === cleanPhone);
      if (existing) {
        await updateDoc(doc(db, "customers", existing.id), {
          name: customerName.trim() || existing.name,
          tag: customerTag,
          due: (Number(existing.due) || 0) + dueAmount,
          totalSpent: (Number(existing.totalSpent) || 0) + grandTotal,
        });
      } else {
        await addDoc(collection(db, "customers"), {
          name: customerName.trim() || "Customer",
          phone: cleanPhone,
          tag: customerTag,
          due: dueAmount,
          totalSpent: grandTotal,
        });
      }
    }

    setLastReceipt({ ...salePayload, time: new Date().toLocaleString("en-GB") });
    setCart([]);
    setPaidInput("");
    setDiscountInput("");
    notify(`ইনভয়েস ${invoiceNo} সেভ হয়েছে`);
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (!expTitle.trim() || !expAmount) return;
    await addDoc(collection(db, "expenses"), {
      title: expTitle.trim(),
      amount: Number(expAmount) || 0,
      createdAt: serverTimestamp(),
    });
    setExpTitle("");
    setExpAmount("");
    notify("খরচ যুক্ত হয়েছে");
  };

  const collectDue = async (cust, amount) => {
    const pay = Math.min(Number(cust.due) || 0, Math.max(0, Number(amount) || 0));
    if (pay <= 0) return;
    await updateDoc(doc(db, "customers", cust.id), { due: (Number(cust.due) || 0) - pay });
    notify(`${cust.name}-এর ${fmtBDT(pay)} বাকি জমা হয়েছে`);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = catFilter === "All" || p.category === catFilter;
      if (!catOk) return false;
      if (!q) return true;
      const baseMatch = [p.brand, p.name, p.sku, p.barcode].some((x) => (x || "").toLowerCase().includes(q));
      const varMatch = (p.variants || []).some((v) => [v.size, v.color].some((x) => (x || "").toLowerCase().includes(q)));
      return baseMatch || varMatch;
    });
  }, [products, search, catFilter]);

  const stats = useMemo(() => {
    const todayStr = new Date().toDateString();
    const isToday = (ts) => {
      const d = ts?.toDate ? ts.toDate() : null;
      return d ? d.toDateString() === todayStr : true;
    };
    const todaySales = sales.filter((s) => isToday(s.createdAt));
    const todayExpenses = expenses.filter((e) => isToday(e.createdAt));
    const salesTotal = todaySales.reduce((a, b) => a + (Number(b.total) || 0), 0);
    const grossProfit = todaySales.reduce((a, b) => a + (Number(b.profit) || 0), 0);
    const expenseTotal = todayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const netProfit = grossProfit - expenseTotal;
    const stockPairs = products.reduce((a, p) => a + (p.variants || []).reduce((x, v) => x + (Number(v.qty) || 0), 0), 0);
    const totalDue = customers.reduce((a, c) => a + (Number(c.due) || 0), 0);
    return { salesTotal, grossProfit, expenseTotal, netProfit, stockPairs, totalDue };
  }, [sales, expenses, products, customers]);

  const exportSalesCSV = () => {
    const rows = [
      ["Invoice", "Customer", "Phone", "Tag", "Payment", "Total", "Paid", "Due", "Profit"],
      ...sales.map((s) => [s.invoiceNo, s.customerName, s.customerPhone, s.customerTag, s.paymentMethod, s.total, s.paid, s.due, s.profit]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rakib-shoe-store-sales.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-root">
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        body { margin: 0; background: #f8fafc; color: #0f172a; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
        .app-root { max-width: 1140px; margin: 0 auto; padding: 16px; }
        .panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; box-shadow: 0 1px 3px rgba(15,23,42,.04); }
        .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
        .muted { color: #64748b; font-size: 13px; }
        .nav { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
        .nav button { border: 1px solid #cbd5e1; background: #fff; color: #334155; padding: 9px 14px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; }
        .nav button.active { background: #0f172a; color: #fff; border-color: #0f172a; }
        .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-top: 14px; }
        .kpi-val { font-size: 20px; font-weight: 800; margin-top: 4px; }
        .layout-pos { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; margin-top: 14px; }
        @media (max-width: 860px) { .layout-pos { grid-template-columns: 1fr; } }
        .grid-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
        input, select { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 14px; background: #fff; color: #0f172a; }
        .btn { border: 0; border-radius: 10px; padding: 9px 13px; font-size: 13px; font-weight: 700; cursor: pointer; }
        .btn-dark { background: #0f172a; color: #fff; }
        .btn-green { background: #059669; color: #fff; }
        .btn-soft { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
        .btn-red { background: #fee2e2; color: #b91c1c; }
        .prod-card { border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px; background: #fff; display: flex; flex-direction: column; gap: 10px; }
        .prod-top { display: flex; gap: 12px; align-items: center; }
        .thumb { width: 64px; height: 64px; border-radius: 10px; object-fit: cover; background: #f1f5f9; border: 1px solid #e2e8f0; flex-shrink: 0; }
        .var-list { display: flex; flex-wrap: wrap; gap: 6px; }
        .var-pill { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 9px; padding: 5px 9px; font-size: 12px; font-weight: 600; cursor: pointer; }
        .var-pill.low { border-color: #f59e0b; background: #fffbeb; color: #92400e; }
        .var-pill.out { opacity: .45; cursor: not-allowed; }
        .tag { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #e2e8f0; color: #334155; }
        .toast { background: #0f172a; color: #fff; padding: 7px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
        .receipt { background: #fff; border: 1px dashed #0f172a; border-radius: 12px; padding: 14px; margin-top: 14px; }
        @media print {
          body { background: #fff; }
          .no-print { display: none !important; }
          .receipt { width: ${paperSize}; margin: 0; border: 0; padding: 0; font-size: 11px; }
        }
      `}</style>

      <div className="panel topbar no-print">
        <div>
          <h1 className="h1">Rakib Shoe Store — POS & Stock</h1>
          <div className="muted">Chattogram • Live Firestore • Size, Color, Barcode, Profit & Receipt</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {toast && <span className="toast">{toast}</span>}
          <select value={paperSize} onChange={(e) => setPaperSize(e.target.value)} style={{ width: "auto" }}>
            <option value="58mm">58mm Thermal</option>
            <option value="80mm">80mm Thermal</option>
          </select>
          <button className="btn btn-soft" onClick={exportSalesCSV}>CSV Export</button>
          {lastReceipt && <button className="btn btn-dark" onClick={() => window.print()}>Print Receipt</button>}
        </div>
      </div>

      <div className="nav no-print">
        <button className={tab === "pos" ? "active" : ""} onClick={() => setTab("pos")}>POS Billing</button>
        <button className={tab === "inventory" ? "active" : ""} onClick={() => setTab("inventory")}>Stock & Variants ({products.length})</button>
        <button className={tab === "customers" ? "active" : ""} onClick={() => setTab("customers")}>Customers & Due ({customers.length})</button>
        <button className={tab === "reports" ? "active" : ""} onClick={() => setTab("reports")}>Profit & Expenses</button>
      </div>

      <div className="kpis no-print">
        <div className="panel"><div className="muted">আজকের বিক্রি</div><div className="kpi-val">{fmtBDT(stats.salesTotal)}</div></div>
        <div className="panel"><div className="muted">আজকের নেট প্রফিট</div><div className="kpi-val" style={{ color: stats.netProfit >= 0 ? "#059669" : "#b91c1c" }}>{fmtBDT(stats.netProfit)}</div></div>
        <div className="panel"><div className="muted">মোট স্টক</div><div className="kpi-val">{stats.stockPairs} জোড়া</div></div>
        <div className="panel"><div className="muted">মোট কাস্টমার বাকি</div><div className="kpi-val" style={{ color: "#b91c1c" }}>{fmtBDT(stats.totalDue)}</div></div>
      </div>

      {tab === "pos" && (
        <div className="layout-pos">
          <div className="panel no-print" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="grid-form">
              <input
                placeholder="বারকোড স্ক্যান করুন বা নাম / ব্র্যান্ড / সাইজ / কালার খুঁজুন..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredProducts.length === 1) {
                    const p = filteredProducts[0];
                    const idx = (p.variants || []).findIndex((v) => Number(v.qty) > 0);
                    if (idx > -1) {
                      addToCart(p, p.variants[idx], idx);
                      setSearch("");
                    }
                  }
                }}
              />
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                <option value="All">সব ক্যাটাগরি</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Kids">Kids</option>
                <option value="Bags">Bags</option>
              </select>
            </div>

            {filteredProducts.length === 0 ? (
              <div style={{ textAlign: "center", padding: 24 }} className="muted">
                কোনো প্রোডাক্ট নেই।{" "}
                <button className="btn btn-soft" onClick={seedDemoProducts}>ডেমো জুতা লোড করুন</button>
              </div>
            ) : (
              filteredProducts.map((p) => (
                <div key={p.id} className="prod-card">
                  <div className="prod-top">
                    <img
                      className="thumb"
                      src={p.imageUrl || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect width='64' height='64' fill='%23f1f5f9'/%3E%3Ctext x='50%25' y='54%25' text-anchor='middle' fill='%2364748b' font-size='11'%3EShoe%3C/text%3E%3C/svg%3E"}
                      alt={p.name}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                        <strong>{p.brand} {p.name}</strong>
                        <span className="tag">{p.category}</span>
                        {p.barcode && <span className="tag">BC: {p.barcode}</span>}
                      </div>
                      <div className="muted" style={{ marginTop: 3 }}>
                        বিক্রি: <b>{fmtBDT(p.sellPrice)}</b> • কস্ট: {fmtBDT(p.costPrice)} • SKU: {p.sku}
                      </div>
                    </div>
                  </div>
                  <div className="var-list">
                    {(p.variants || []).map((v, idx) => {
                      const qty = Number(v.qty) || 0;
                      return (
                        <button
                          key={idx}
                          disabled={qty <= 0}
                          onClick={() => addToCart(p, v, idx)}
                          className={`var-pill ${qty === 0 ? "out" : qty <= 2 ? "low" : ""}`}
                        >
                          {v.color} • Sz {v.size} ({qty} জোড়া)
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="panel no-print" style={{ display: "flex", flexDirection: "column", gap: 10, alignSelf: "start" }}>
            <strong>বিলিং কার্ট ({cart.reduce((s, c) => s + c.qty, 0)} জোড়া)</strong>
            {cart.length === 0 ? (
              <div className="muted">বাম পাশের সাইজ-কালার বাটনে চাপলে কার্টে আসবে।</div>
            ) : (
              cart.map((c) => (
                <div key={c.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #f1f5f9", paddingBottom: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{c.brand} {c.name}</div>
                    <div className="muted">{c.color} • Sz {c.size} × {c.qty}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <b>{fmtBDT(c.sellPrice * c.qty)}</b>
                    <button className="btn btn-red" style={{ padding: "4px 8px" }} onClick={() => setCart((prev) => prev.filter((x) => x.key !== c.key))}>×</button>
                  </div>
                </div>
              ))
            )}

            <div className="grid-form">
              <input placeholder="কাস্টমার ফোন (অটো খুঁজবে)" value={customerPhone} onChange={(e) => handlePhoneLookup(e.target.value)} />
              <input placeholder="কাস্টমারের নাম" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              <select value={customerTag} onChange={(e) => setCustomerTag(e.target.value)}>
                <option value="Permanent">Permanent</option>
                <option value="Trusted">Trusted</option>
                <option value="VIP">VIP</option>
              </select>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="Cash">Cash</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Card">Card</option>
                <option value="Due">Due</option>
              </select>
              <input type="number" placeholder="ডিসকাউন্ট ৳" value={discountInput} onChange={(e) => setDiscountInput(e.target.value)} />
              <input type="number" placeholder="জমা টাকা (খালি=ফুল)" value={paidInput} onChange={(e) => setPaidInput(e.target.value)} />
            </div>

            <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 10, fontSize: 14, display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span>মোট:</span><b>{fmtBDT(grandTotal)}</b></div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#b91c1c" }}><span>বাকি:</span><b>{fmtBDT(dueAmount)}</b></div>
            </div>

            <button className="btn btn-green" style={{ padding: 12 }} onClick={checkoutSale}>
              বিক্রি সম্পন্ন ও রিসিট তৈরি
            </button>
          </div>
        </div>
      )}

      {tab === "inventory" && (
        <div className="panel no-print" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 14 }}>
          <form onSubmit={createProduct} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <strong>নতুন জুতার মডেল + একাধিক সাইজ/কালার যুক্ত করুন</strong>
            <div className="grid-form">
              <input placeholder="ব্র্যান্ড" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
              <input required placeholder="মডেলের নাম" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option>Men</option><option>Women</option><option>Kids</option><option>Bags</option>
              </select>
              <input placeholder="বারকোড" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
              <input type="number" placeholder="কস্ট প্রাইস ৳" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
              <input required type="number" placeholder="সেল প্রাইস ৳" value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: e.target.value })} />
              <input type="file" accept="image/*" onChange={handleImageFile} />
            </div>

            <div className="row" style={{ flexWrap: "wrap" }}>
              <input style={{ width: 110 }} placeholder="সাইজ" value={vSize} onChange={(e) => setVSize(e.target.value)} />
              <input style={{ width: 140 }} placeholder="কালার" value={vColor} onChange={(e) => setVColor(e.target.value)} />
              <input style={{ width: 100 }} type="number" placeholder="জোড়া" value={vQty} onChange={(e) => setVQty(e.target.value)} />
              <button type="button" className="btn btn-soft" onClick={addVariantToDraft}>+ ভ্যারিয়েন্ট যোগ</button>
              <span className="muted">বর্তমানে {form.variants.length}টি সাইজ-কালার রেডি</span>
            </div>

            <button type="submit" className="btn btn-dark">স্টকে সেভ করুন</button>
          </form>

          {products.map((p) => (
            <div key={p.id} className="prod-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div><strong>{p.brand} {p.name}</strong> <span className="muted">({p.category} • {fmtBDT(p.sellPrice)})</span></div>
                <button className="btn btn-red" onClick={() => deleteProduct(p.id)}>মুছুন</button>
              </div>
              <div className="var-list">
                {(p.variants || []).map((v, idx) => (
                  <div key={idx} className="var-pill" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span>{v.color} Sz {v.size}: <b>{v.qty}</b></span>
                    <button type="button" className="btn btn-soft" style={{ padding: "2px 7px" }} onClick={() => adjustVariantQty(p, idx, -1)}>-</button>
                    <button type="button" className="btn btn-green" style={{ padding: "2px 7px" }} onClick={() => adjustVariantQty(p, idx, 1)}>+</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "customers" && (
        <div className="panel no-print" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <strong>ট্রাস্টেড ও পার্মানেন্ট কাস্টমার লেজার</strong>
          {customers.map((c) => (
            <div key={c.id} className="prod-card" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
              <div>
                <strong>{c.name}</strong> <span className="tag">{c.tag || "Permanent"}</span>
                <div className="muted">ফোন: {c.phone} • মোট কেনা: {fmtBDT(c.totalSpent)}</div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <b style={{ color: Number(c.due) > 0 ? "#b91c1c" : "#059669" }}>বাকি: {fmtBDT(c.due)}</b>
                {Number(c.due) > 0 && (
                  <button className="btn btn-green" onClick={() => collectDue(c, c.due)}>ফুল বাকি আদায়</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "reports" && (
        <div className="panel no-print" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 14 }}>
          <form onSubmit={addExpense} className="grid-form">
            <input required placeholder="দৈনিক খরচ (যেমন: ভাড়া, প্যাকিং, নাস্তা)" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} />
            <input required type="number" placeholder="টাকা ৳" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
            <button type="submit" className="btn btn-dark">খরচ যোগ করুন</button>
          </form>
          <div className="muted">
            আজকের গ্রস প্রফিট: <b>{fmtBDT(stats.grossProfit)}</b> • আজকের খরচ: <b>{fmtBDT(stats.expenseTotal)}</b> • নেট প্রফিট: <b>{fmtBDT(stats.netProfit)}</b>
          </div>
          {sales.slice(0, 20).map((s) => (
            <div key={s.id} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f1f5f9", paddingBottom: 8, fontSize: 13 }}>
              <div><b>{s.invoiceNo}</b> — {s.customerName} ({s.customerTag})</div>
              <div>{fmtBDT(s.total)} <span style={{ color: "#059669" }}>(Profit: {fmtBDT(s.profit)})</span></div>
            </div>
          ))}
        </div>
      )}

      {lastReceipt && (
        <div className="receipt">
          <div style={{ textAlign: "center" }}>
            <strong style={{ fontSize: 15 }}>Rakib Shoe Store</strong>
            <div className="muted">{lastReceipt.invoiceNo} • {lastReceipt.time}</div>
          </div>
          <hr style={{ border: 0, borderTop: "1px dashed #64748b", margin: "8px 0" }} />
          <div style={{ fontSize: 12 }}>কাস্টমার: <b>{lastReceipt.customerName}</b> ({lastReceipt.customerTag}) • {lastReceipt.customerPhone}</div>
          {(lastReceipt.items || []).map((it, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 4 }}>
              <span>{it.brand} {it.name} ({it.color} Sz {it.size}) × {it.qty}</span>
              <b>{fmtBDT(it.sellPrice * it.qty)}</b>
            </div>
          ))}
          <hr style={{ border: 0, borderTop: "1px dashed #64748b", margin: "8px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>মোট:</span><b>{fmtBDT(lastReceipt.total)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>জমা ({lastReceipt.paymentMethod}):</span><span>{fmtBDT(lastReceipt.paid)}</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>বাকি:</span><b>{fmtBDT(lastReceipt.due)}</b></div>
          <button className="btn btn-dark no-print" style={{ width: "100%", marginTop: 10 }} onClick={() => window.print()}>
            {paperSize} রিসিট প্রিন্ট করুন
          </button>
        </div>
      )}
    </div>
  );
}
