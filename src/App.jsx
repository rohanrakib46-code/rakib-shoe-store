import React, { useEffect, useMemo, useState } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";

const STORE_CONFIG = {
  brandHeader: "BATA",
  shopName: "Rakib Shoe",
  addressLine1: "Alongkar Shopping Complex",
  addressLine2: "Under ground Floor",
  shopNo: "Shop No:30",
  area: "Pahartoli Chattogram",
  tel: "01750804210",
  bkash: "01975657103",
  policyText:
    "[Exchange] এর সকল প্রকার সুবিধা আছে; মাল এর পরিবর্তে মাল । Cash Back এর কোন system নাই! ব্যবহার করা পণ্য ফেরত যোগ্য নয়।",
  footerLine1: "You will come again",
  footerLine2: "Thank You........",
  requirePhoneForDue: true,
  warnBelowCost: true,
};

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

function ThermalReceipt({ receipt, config, paperSize = "58mm" }) {
  if (!receipt) return null;

  const firstItem = receipt.items?.[0] || {};
  const totalPairs = (receipt.items || []).reduce(
    (s, it) => s + (Number(it.qty) || 0),
    0
  );
  const discountPct =
    Number(receipt.subtotal) > 0
      ? Math.round(
          ((Number(receipt.discount) || 0) / Number(receipt.subtotal)) * 100
        )
      : 0;
  const dateFormatted =
    receipt.time ||
    new Date(receipt.createdAt || Date.now()).toLocaleDateString("en-GB");

  return (
    <div className="rkb-receipt-wrap">
      <style>{`
        .rkb-receipt-wrap {
          background: #fff;
          color: #111827;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          padding: 14px;
          max-width: 340px;
          margin: 14px auto 0;
          font-family: system-ui, -apple-system, "Noto Sans Bengali", sans-serif;
        }
        .rkb-center { text-align: center; }
        .rkb-brand { font-size: 16px; font-weight: 900; letter-spacing: 0.04em; }
        .rkb-shop { font-size: 15px; font-weight: 800; margin-top: 2px; }
        .rkb-addr, .rkb-contacts { font-size: 12px; font-weight: 700; line-height: 1.4; }
        .rkb-contacts { margin-top: 6px; font-weight: 800; }
        .rkb-policy { font-size: 11.5px; font-weight: 700; line-height: 1.45; margin-top: 8px; text-align: left; }
        .rkb-lines { margin-top: 10px; font-size: 12.5px; font-weight: 800; line-height: 1.55; text-align: left; }
        .rkb-items { margin-top: 6px; padding-top: 6px; border-top: 1px dashed #64748b; font-size: 11.5px; font-weight: 600; }
        .rkb-footer { margin-top: 10px; text-align: center; font-size: 12px; font-weight: 800; line-height: 1.4; }
        .rkb-print-btn { width: 100%; margin-top: 12px; padding: 10px 12px; border: 0; border-radius: 10px; background: #0f172a; color: #fff; font-weight: 800; cursor: pointer; }
        @media print {
          body * { visibility: hidden; }
          .rkb-receipt-wrap, .rkb-receipt-wrap * { visibility: visible; }
          .rkb-receipt-wrap {
            position: fixed;
            left: 0;
            top: 0;
            width: ${paperSize};
            max-width: ${paperSize};
            margin: 0;
            padding: 4px;
            border: 0;
            border-radius: 0;
          }
          .rkb-print-btn { display: none !important; }
        }
      `}</style>

      <div className="rkb-center">
        <div className="rkb-brand">{config.brandHeader}</div>
        <div className="rkb-shop">{config.shopName}</div>
        <div className="rkb-addr">{config.addressLine1}</div>
        <div className="rkb-addr">{config.addressLine2}</div>
        <div className="rkb-addr">{config.shopNo}</div>
        <div className="rkb-addr">{config.area}</div>
        <div className="rkb-contacts">
          <div>Tel : {config.tel}</div>
          <div>Bkash : {config.bkash}</div>
        </div>
      </div>

      <div className="rkb-policy">{config.policyText}</div>

      <div className="rkb-lines">
        <div>
          * C.NAME :{" "}
          {receipt.customerPhone && receipt.customerPhone !== "-"
            ? receipt.customerPhone
            : receipt.customerName}
        </div>
        <div>
          * ART NO :{" "}
          {firstItem.sku || firstItem.barcode || firstItem.name || "-"}
        </div>
        <div>* Amount : {Number(receipt.subtotal || receipt.total || 0)}tk</div>
        <div>* Discount : {discountPct}%</div>
        <div>* Size No : {firstItem.size || "-"}</div>
        <div>* Pair No : {totalPairs}pair</div>
        <div>* Total Bil : {Number(receipt.total || 0)}tk</div>
        <div>* Date No : {dateFormatted}</div>
        {Number(receipt.due) > 0 && (
          <div>* Due Bil : {Number(receipt.due)}tk</div>
        )}
      </div>

      {(receipt.items || []).length > 1 && (
        <div className="rkb-items">
          {receipt.items.map((it, idx) => (
            <div key={idx}>
              {it.brand} {it.name} ({it.color || "-"}, Sz {it.size}) × {it.qty} ={" "}
              {Number(it.sellPrice || it.price || 0) * Number(it.qty || 1)}tk
            </div>
          ))}
        </div>
      )}

      <div className="rkb-footer">
        <div>{config.footerLine1}</div>
        <div>{config.footerLine2}</div>
      </div>

      <button
        type="button"
        className="rkb-print-btn"
        onClick={() => window.print()}
      >
        {paperSize} রিসিট প্রিন্ট করুন
      </button>
    </div>
  );
}

export default function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState("cashier");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState("pos");
  const [paperSize, setPaperSize] = useState("58mm");
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState("");

  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [expenses, setExpenses] = useState([]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");

  const [cart, setCart] = useState([]);
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerTag, setCustomerTag] = useState("Permanent");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paidInput, setPaidInput] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [lastReceipt, setLastReceipt] = useState(null);

  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [vSize, setVSize] = useState("41");
  const [vColor, setVColor] = useState("Black");
  const [vQty, setVQty] = useState("3");
  const [saving, setSaving] = useState(false);

  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");

  const isAdmin = userRole === "admin";

  const notify = (t) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u || null);
      if (!u) {
        setUserRole("cashier");
        setAuthReady(true);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        const roleFromDb = snap.exists() ? snap.data()?.role : "cashier";
        setUserRole(roleFromDb === "admin" ? "admin" : "cashier");
      } catch {
        setUserRole("cashier");
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    const onErr = (name) => (err) => {
      setErrorMsg(`${name} Read Error: ${err?.message || "Permission denied"}`);
    };

    const sortByDate = (list) =>
      [...list].sort(
        (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      );

    const u1 = onSnapshot(
      collection(db, "products"),
      (s) =>
        setProducts(
          sortByDate(s.docs.map((d) => ({ id: d.id, variants: [], ...d.data() })))
        ),
      onErr("Products")
    );
    const u2 = onSnapshot(
      collection(db, "sales"),
      (s) =>
        setSales(sortByDate(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onErr("Sales")
    );
    const u3 = onSnapshot(
      collection(db, "customers"),
      (s) => setCustomers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      onErr("Customers")
    );
    const u4 = onSnapshot(
      collection(db, "expenses"),
      (s) =>
        setExpenses(
          sortByDate(s.docs.map((d) => ({ id: d.id, ...d.data() })))
        ),
      onErr("Expenses")
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [authReady, authUser]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    } catch (err) {
      setAuthError(err?.message || "লগইন ব্যর্থ হয়েছে");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 320 / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setForm((f) => ({
          ...f,
          imageUrl: canvas.toDataURL("image/jpeg", 0.68),
        }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const addVariantToDraft = () => {
    if (!vSize.trim() || !vColor.trim()) return;
    setForm((f) => ({
      ...f,
      variants: [
        ...f.variants,
        {
          size: vSize.trim(),
          color: vColor.trim(),
          qty: Math.max(0, Number(vQty) || 0),
        },
      ],
    }));
  };

  const createProduct = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!form.name.trim() || !form.sellPrice) {
      return setErrorMsg("জুতার নাম এবং সেল প্রাইস দিন।");
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "products"), {
        brand: form.brand.trim() || STORE_CONFIG.brandHeader,
        name: form.name.trim(),
        category: form.category,
        sku: form.sku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
        barcode: form.barcode.trim(),
        costPrice: Number(form.costPrice) || 0,
        sellPrice: Number(form.sellPrice) || 0,
        imageUrl: form.imageUrl || "",
        variants: form.variants.length
          ? form.variants
          : [{ size: "41", color: "Black", qty: 1 }],
        createdAt: serverTimestamp(),
      });
      setForm(EMPTY_PRODUCT);
      notify("নতুন মডেল স্টকে সেভ হয়েছে");
    } catch (err) {
      setErrorMsg(`Save Failed: ${err?.message || "Permission denied"}`);
    } finally {
      setSaving(false);
    }
  };

  const adjustVariantQty = async (product, vIndex, delta) => {
    try {
      const nextVariants = (product.variants || []).map((v, i) =>
        i === vIndex ? { ...v, qty: Math.max(0, (Number(v.qty) || 0) + delta) } : v
      );
      await updateDoc(doc(db, "products", product.id), {
        variants: nextVariants,
      });
    } catch (err) {
      setErrorMsg(`Stock Update Failed: ${err?.message}`);
    }
  };

  const deleteProduct = async (id) => {
    if (!isAdmin) return setErrorMsg("শুধু Admin প্রোডাক্ট ডিলিট করতে পারবে।");
    try {
      await deleteDoc(doc(db, "products", id));
      notify("মডেল মুছে ফেলা হয়েছে");
    } catch (err) {
      setErrorMsg(`Delete Failed: ${err?.message}`);
    }
  };

  const addToCart = (product, variant, vIndex) => {
    if ((Number(variant.qty) || 0) <= 0)
      return notify("এই সাইজ-কালারের স্টক শেষ");
    const key = `${product.id}__${vIndex}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx > -1) {
        const cur = prev[idx];
        if (cur.qty + 1 > variant.qty) return prev;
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
          sku: product.sku || "",
          barcode: product.barcode || "",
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

  const handlePhoneLookup = (phoneVal) => {
    setCustomerPhone(phoneVal);
    const found = customers.find(
      (c) => (c.phone || "").replace(/\s+/g, "") === phoneVal.replace(/\s+/g, "")
    );
    if (found) {
      setCustomerName(found.name || "");
      setCustomerTag(found.tag || "Permanent");
    }
  };

  const subtotal = useMemo(
    () => cart.reduce((s, c) => s + c.sellPrice * c.qty, 0),
    [cart]
  );
  const discount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const grandTotal = Math.max(0, subtotal - discount);
  const paidAmount =
    paidInput === "" ? grandTotal : Math.max(0, Number(paidInput) || 0);
  const dueAmount = Math.max(0, grandTotal - paidAmount);

  const checkoutSale = async () => {
    if (cart.length === 0) return notify("কার্টে কোনো জুতা নেই");
    setErrorMsg("");

    if (
      STORE_CONFIG.requirePhoneForDue &&
      dueAmount > 0 &&
      !customerPhone.trim()
    ) {
      return setErrorMsg("বাকি রাখতে কাস্টমারের ফোন নম্বর বাধ্যতামূলক।");
    }

    const totalCost = cart.reduce((s, c) => s + c.costPrice * c.qty, 0);
    if (STORE_CONFIG.warnBelowCost && grandTotal < totalCost) {
      const ok = window.confirm(
        "মোট বিক্রয়মূল্য কস্ট প্রাইসের চেয়ে কম। তবুও বিক্রি করবেন?"
      );
      if (!ok) return;
    }

    try {
      const grouped = new Map();
      for (const c of cart) {
        const arr = grouped.get(c.productId) || [];
        arr.push(c);
        grouped.set(c.productId, arr);
      }

      // বিক্রি হলে স্টক কমবে
      for (const [productId, list] of grouped.entries()) {
        const prod = products.find((p) => p.id === productId);
        if (!prod) continue;
        const nextVariants = (prod.variants || []).map((v, i) => {
          const hit = list.find((x) => x.vIndex === i);
          return hit
            ? { ...v, qty: Math.max(0, (Number(v.qty) || 0) - hit.qty) }
            : v;
        });
        await updateDoc(doc(db, "products", productId), {
          variants: nextVariants,
        });
      }

      const invoiceNo = `RSS-${Date.now().toString().slice(-6)}`;
      const salePayload = {
        invoiceNo,
        items: cart.map(({ key, maxQty, ...rest }) => rest),
        subtotal,
        discount,
        total: grandTotal,
        cost: totalCost,
        paid: Math.min(grandTotal, paidAmount),
        due: dueAmount,
        profit: grandTotal - totalCost,
        paymentMethod,
        customerName: customerName.trim() || "Walk-in Customer",
        customerPhone: customerPhone.trim() || "-",
        customerTag,
        cashierEmail: authUser?.email || "",
        createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, "sales"), salePayload);

      const cleanPhone = customerPhone.trim();
      if (cleanPhone) {
        const existing = customers.find(
          (c) => (c.phone || "").trim() === cleanPhone
        );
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

      setLastReceipt({
        ...salePayload,
        time: new Date().toLocaleDateString("en-GB"),
      });
      setCart([]);
      setPaidInput("");
      setDiscountInput("");
      notify(`ইনভয়েস ${invoiceNo} সেভ হয়েছে ও স্টক কমেছে`);
    } catch (err) {
      setErrorMsg(`Checkout Failed: ${err?.message}`);
    }
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (!isAdmin) return setErrorMsg("শুধু Admin খরচ যোগ করতে পারবে।");
    if (!expTitle.trim() || !expAmount) return;
    try {
      await addDoc(collection(db, "expenses"), {
        title: expTitle.trim(),
        amount: Number(expAmount) || 0,
        createdAt: serverTimestamp(),
      });
      setExpTitle("");
      setExpAmount("");
      notify("খরচ যুক্ত হয়েছে");
    } catch (err) {
      setErrorMsg(`Expense Failed: ${err?.message}`);
    }
  };

  const collectDue = async (cust, amount) => {
    try {
      const pay = Math.min(
        Number(cust.due) || 0,
        Math.max(0, Number(amount) || 0)
      );
      if (pay <= 0) return;
      await updateDoc(doc(db, "customers", cust.id), {
        due: (Number(cust.due) || 0) - pay,
      });
      notify(`${cust.name}-এর ${fmtBDT(pay)} বাকি জমা হয়েছে`);
    } catch (err) {
      setErrorMsg(`Due Update Failed: ${err?.message}`);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = catFilter === "All" || p.category === catFilter;
      if (!catOk) return false;
      if (!q) return true;
      const baseMatch = [p.brand, p.name, p.sku, p.barcode].some((x) =>
        (x || "").toLowerCase().includes(q)
      );
      const varMatch = (p.variants || []).some((v) =>
        [v.size, v.color].some((x) => (x || "").toLowerCase().includes(q))
      );
      return baseMatch || varMatch;
    });
  }, [products, search, catFilter]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    const getDate = (ts) => (ts?.toDate ? ts.toDate() : now);
    const isToday = (ts) => getDate(ts).toDateString() === todayStr;
    const isThisMonth = (ts) => {
      const d = getDate(ts);
      return d.getMonth() === curMonth && d.getFullYear() === curYear;
    };

    const calcSaleCost = (s) => {
      if (typeof s.cost === "number") return s.cost;
      return (s.items || []).reduce(
        (sum, it) => sum + (Number(it.costPrice) || 0) * (Number(it.qty) || 0),
        0
      );
    };

    const dailySalesList = sales.filter((s) => isToday(s.createdAt));
    const monthlySalesList = sales.filter((s) => isThisMonth(s.createdAt));

    const dailySell = dailySalesList.reduce(
      (a, b) => a + (Number(b.total) || 0),
      0
    );
    const monthlySell = monthlySalesList.reduce(
      (a, b) => a + (Number(b.total) || 0),
      0
    );

    const dailyCost = dailySalesList.reduce((a, b) => a + calcSaleCost(b), 0);
    const monthlyCost = monthlySalesList.reduce((a, b) => a + calcSaleCost(b), 0);

    const dailyProfit = dailySalesList.reduce((a, b) => {
      const p =
        typeof b.profit === "number"
          ? b.profit
          : (Number(b.total) || 0) - calcSaleCost(b);
      return a + p;
    }, 0);

    const monthlyProfit = monthlySalesList.reduce((a, b) => {
      const p =
        typeof b.profit === "number"
          ? b.profit
          : (Number(b.total) || 0) - calcSaleCost(b);
      return a + p;
    }, 0);

    const expenseTotal = expenses
      .filter((e) => isToday(e.createdAt))
      .reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const monthlyExpenseTotal = expenses
      .filter((e) => isThisMonth(e.createdAt))
      .reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const stockPairs = products.reduce(
      (a, p) =>
        a +
        (p.variants || []).reduce((x, v) => x + (Number(v.qty) || 0), 0),
      0
    );
    const totalDue = customers.reduce(
      (a, c) => a + (Number(c.due) || 0),
      0
    );

    return {
      dailySell,
      monthlySell,
      dailyCost,
      monthlyCost,
      dailyProfit,
      monthlyProfit,
      grossProfit: dailyProfit,
      expenseTotal,
      monthlyExpenseTotal,
      netProfit: dailyProfit - expenseTotal,
      monthlyNetProfit: monthlyProfit - monthlyExpenseTotal,
      stockPairs,
      totalDue,
    };
  }, [sales, expenses, products, customers]);

  if (!authReady) {
    return (
      <div style={{ maxWidth: 380, margin: "80px auto", textAlign: "center" }}>
        লোড হচ্ছে...
      </div>
    );
  }

  if (!authUser) {
    return (
      <div
        style={{
          maxWidth: 380,
          margin: "60px auto",
          padding: 20,
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 16,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h2 style={{ margin: "0 0 4px" }}>{STORE_CONFIG.shopName} Login</h2>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 14 }}>
          {STORE_CONFIG.area} • Admin & Cashier
        </div>
        <form onSubmit={handleLogin} style={{ display: "grid", gap: 10 }}>
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #cbd5e1" }}
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #cbd5e1" }}
          />
          {authError && (
            <div style={{ color: "#b91c1c", fontSize: 13 }}>{authError}</div>
          )}
          <button
            type="submit"
            disabled={loggingIn}
            style={{
              padding: 11,
              borderRadius: 10,
              border: 0,
              background: "#0f172a",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {loggingIn ? "লগইন হচ্ছে..." : "লগইন করুন"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-root">
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        body { margin: 0; background: #f8fafc; color: #0f172a; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
        .app-root { max-width: 1140px; margin: 0 auto; padding: 16px; }
        .panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
        .err-box { background: #fef2f2; border: 1px solid #ef4444; color: #991b1b; border-radius: 12px; padding: 12px; margin-top: 12px; font-size: 13px; font-weight: 700; }
        .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .nav { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
        .nav button { border: 1px solid #cbd5e1; background: #fff; color: #334155; padding: 9px 14px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; }
        .nav button.active { background: #0f172a; color: #fff; border-color: #0f172a; }
        .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-top: 14px; }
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
        .var-list { display: flex; flex-wrap: wrap; gap: 6px; }
        .var-pill { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 9px; padding: 5px 9px; font-size: 12px; font-weight: 600; cursor: pointer; }
      `}</style>

      <div className="panel topbar no-print">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>
            {STORE_CONFIG.shopName} — POS
          </h1>
          <div style={{ fontSize: 12, color: "#64748b" }}>
            {authUser.email} • Role: <b>{userRole.toUpperCase()}</b>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {toast && (
            <span
              style={{
                background: "#0f172a",
                color: "#fff",
                padding: "6px 12px",
                borderRadius: 999,
                fontSize: 12,
              }}
            >
              {toast}
            </span>
          )}
          <select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value)}
            style={{ width: "auto" }}
          >
            <option value="58mm">58mm</option>
            <option value="80mm">80mm</option>
          </select>
          <button className="btn btn-soft" onClick={() => signOut(auth)}>
            Logout
          </button>
        </div>
      </div>

      {errorMsg && <div className="err-box no-print">{errorMsg}</div>}

      <div className="nav no-print">
        <button
          className={tab === "pos" ? "active" : ""}
          onClick={() => setTab("pos")}
        >
          POS Billing
        </button>
        <button
          className={tab === "inventory" ? "active" : ""}
          onClick={() => setTab("inventory")}
        >
          Stock ({products.length})
        </button>
        <button
          className={tab === "customers" ? "active" : ""}
          onClick={() => setTab("customers")}
        >
          Customers ({customers.length})
        </button>
        {isAdmin && (
          <button
            className={tab === "reports" ? "active" : ""}
            onClick={() => setTab("reports")}
          >
            Profit & Expenses
          </button>
        )}
      </div>

      <div className="kpis no-print">
        <div className="panel">
          <div style={{ fontSize: 12, color: "#64748b" }}>আজকের বিক্রি</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            {fmtBDT(stats.dailySell)}
          </div>
        </div>
        <div className="panel">
          <div style={{ fontSize: 12, color: "#64748b" }}>মাসিক বিক্রি</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            {fmtBDT(stats.monthlySell)}
          </div>
        </div>
        {isAdmin && (
          <>
            <div className="panel">
              <div style={{ fontSize: 12, color: "#64748b" }}>আজকের কস্ট</div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>
                {fmtBDT(stats.dailyCost)}
              </div>
            </div>
            <div className="panel">
              <div style={{ fontSize: 12, color: "#64748b" }}>আজকের প্রফিট</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#059669" }}>
                {fmtBDT(stats.dailyProfit)}
              </div>
            </div>
            <div className="panel">
              <div style={{ fontSize: 12, color: "#64748b" }}>নেট প্রফিট</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#059669" }}>
                {fmtBDT(stats.netProfit)}
              </div>
            </div>
          </>
        )}
        <div className="panel">
          <div style={{ fontSize: 12, color: "#64748b" }}>মোট স্টক</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            {stats.stockPairs} জোড়া
          </div>
        </div>
        <div className="panel">
          <div style={{ fontSize: 12, color: "#64748b" }}>মোট বাকি</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "#b91c1c" }}>
            {fmtBDT(stats.totalDue)}
          </div>
        </div>
      </div>

      {tab === "pos" && (
        <div className="layout-pos">
          <div
            className="panel no-print"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div className="grid-form">
              <input
                placeholder="বারকোড / নাম / সাইজ / কালার খুঁজুন..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
              >
                <option value="All">সব ক্যাটাগরি</option>
                <option>Men</option>
                <option>Women</option>
                <option>Kids</option>
                <option>Bags</option>
              </select>
            </div>
            {filteredProducts.length === 0 && (
              <div style={{ color: "#64748b", padding: 16 }}>
                কোনো প্রোডাক্ট নেই। Stock ট্যাব থেকে অ্যাড করুন।
              </div>
            )}
            {filteredProducts.map((p) => (
              <div key={p.id} className="prod-card">
                <strong>
                  {p.brand} {p.name} — {fmtBDT(p.sellPrice)}
                </strong>
                <div className="var-list">
                  {(p.variants || []).map((v, idx) => (
                    <button
                      key={idx}
                      className="var-pill"
                      disabled={(Number(v.qty) || 0) <= 0}
                      onClick={() => addToCart(p, v, idx)}
                    >
                      {v.color} Sz {v.size} ({v.qty} জোড়া)
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div
            className="panel no-print"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              alignSelf: "start",
            }}
          >
            <strong>কার্ট ({cart.reduce((s, c) => s + c.qty, 0)})</strong>
            {cart.map((c) => (
              <div
                key={c.key}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 13,
                }}
              >
                <span>
                  {c.name} ({c.color} Sz {c.size} × {c.qty})
                </span>
                <b>{fmtBDT(c.sellPrice * c.qty)}</b>
              </div>
            ))}
            <div className="grid-form">
              <input
                placeholder="কাস্টমার ফোন"
                value={customerPhone}
                onChange={(e) => handlePhoneLookup(e.target.value)}
              />
              <input
                placeholder="নাম"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <select
                value={customerTag}
                onChange={(e) => setCustomerTag(e.target.value)}
              >
                <option>Permanent</option>
                <option>Trusted</option>
                <option>VIP</option>
              </select>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option>Cash</option>
                <option>bKash</option>
                <option>Nagad</option>
                <option>Card</option>
                <option>Due</option>
              </select>
              <input
                type="number"
                placeholder="ডিসকাউন্ট ৳"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
              />
              <input
                type="number"
                placeholder="জমা টাকা"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
              />
            </div>
            <div>
              মোট: <b>{fmtBDT(grandTotal)}</b> • বাকি:{" "}
              <b style={{ color: "#b91c1c" }}>{fmtBDT(dueAmount)}</b>
            </div>
            <button className="btn btn-green" onClick={checkoutSale}>
              বিক্রি ও রিসিট
            </button>
          </div>
        </div>
      )}

      {tab === "inventory" && (
        <div
          className="panel no-print"
          style={{
            marginTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <form
            onSubmit={createProduct}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <strong>নতুন জুতা যোগ করুন</strong>
            <div className="grid-form">
              <input
                placeholder="ব্র্যান্ড"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
              <input
                required
                placeholder="মডেলের নাম"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option>Men</option>
                <option>Women</option>
                <option>Kids</option>
                <option>Bags</option>
              </select>
              <input
                placeholder="SKU / আর্ট নম্বর"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
              <input
                placeholder="বারকোড"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
              {isAdmin && (
                <input
                  type="number"
                  placeholder="কস্ট ৳"
                  value={form.costPrice}
                  onChange={(e) =>
                    setForm({ ...form, costPrice: e.target.value })
                  }
                />
              )}
              <input
                required
                type="number"
                placeholder="সেল ৳"
                value={form.sellPrice}
                onChange={(e) => setForm({ ...form, sellPrice: e.target.value })}
              />
              <input type="file" accept="image/*" onChange={handleImageFile} />
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                style={{ width: 100 }}
                placeholder="সাইজ"
                value={vSize}
                onChange={(e) => setVSize(e.target.value)}
              />
              <input
                style={{ width: 130 }}
                placeholder="কালার"
                value={vColor}
                onChange={(e) => setVColor(e.target.value)}
              />
              <input
                style={{ width: 90 }}
                type="number"
                placeholder="জোড়া"
                value={vQty}
                onChange={(e) => setVQty(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-soft"
                onClick={addVariantToDraft}
              >
                + ভ্যারিয়েন্ট
              </button>
            </div>
            <button type="submit" className="btn btn-dark" disabled={saving}>
              {saving ? "Saving..." : "স্টকে সেভ করুন"}
            </button>
          </form>

          {products.map((p) => (
            <div key={p.id} className="prod-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <strong>
                  {p.brand} {p.name} ({fmtBDT(p.sellPrice)})
                </strong>
                {isAdmin && (
                  <button
                    className="btn btn-red"
                    onClick={() => deleteProduct(p.id)}
                  >
                    মুছুন
                  </button>
                )}
              </div>
              <div className="var-list">
                {(p.variants || []).map((v, idx) => (
                  <div key={idx} className="var-pill">
                    {v.color} Sz {v.size}: <b>{v.qty}</b>{" "}
                    <button
                      type="button"
                      onClick={() => adjustVariantQty(p, idx, -1)}
                    >
                      -
                    </button>{" "}
                    <button
                      type="button"
                      onClick={() => adjustVariantQty(p, idx, 1)}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "customers" && (
        <div
          className="panel no-print"
          style={{
            marginTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {customers.map((c) => (
            <div
              key={c.id}
              className="prod-card"
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong>{c.name}</strong> ({c.phone}) • বাকি:{" "}
                <b>{fmtBDT(c.due)}</b>
              </div>
              {Number(c.due) > 0 && (
                <button
                  className="btn btn-green"
                  onClick={() => collectDue(c, c.due)}
                >
                  বাকি আদায়
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "reports" && isAdmin && (
        <div
          className="panel no-print"
          style={{
            marginTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <form onSubmit={addExpense} className="grid-form">
            <input
              required
              placeholder="খরচের বিবরণ"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
            />
            <input
              required
              type="number"
              placeholder="টাকা ৳"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
            />
            <button type="submit" className="btn btn-dark">
              খরচ যোগ করুন
            </button>
          </form>
          <div>
            আজকের বিক্রি: <b>{fmtBDT(stats.dailySell)}</b> • আজকের কস্ট:{" "}
            <b>{fmtBDT(stats.dailyCost)}</b> • গ্রস প্রফিট:{" "}
            <b>{fmtBDT(stats.grossProfit)}</b> • খরচ:{" "}
            <b>{fmtBDT(stats.expenseTotal)}</b> • নেট প্রফিট:{" "}
            <b>{fmtBDT(stats.netProfit)}</b>
          </div>
          <div>
            মাসিক বিক্রি: <b>{fmtBDT(stats.monthlySell)}</b> • মাসিক কস্ট:{" "}
            <b>{fmtBDT(stats.monthlyCost)}</b> • মাসিক প্রফিট:{" "}
            <b>{fmtBDT(stats.monthlyProfit)}</b> • মাসিক খরচ:{" "}
            <b>{fmtBDT(stats.monthlyExpenseTotal)}</b> • মাসিক নেট:{" "}
            <b>{fmtBDT(stats.monthlyNetProfit)}</b>
          </div>
        </div>
      )}

      <ThermalReceipt
        receipt={lastReceipt}
        config={STORE_CONFIG}
        paperSize={paperSize}
      />
    </div>
  );
}
