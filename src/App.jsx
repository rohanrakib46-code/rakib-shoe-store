import React, { useState, useMemo, useEffect } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  ShoppingBag,
  Package,
  Users,
  Receipt,
  MoreHorizontal,
  Search,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  Wifi,
  WifiOff,
  RefreshCw,
  Printer,
  Share2,
  Copy,
  X,
  ShieldCheck,
  ChevronRight,
  Store,
  Phone,
  MapPin,
} from 'lucide-react';

const INITIAL_SHOES = [
  {
    brand: 'Apex',
    model: 'Moc-Toe Leather Loafer',
    category: 'Formal',
    gender: 'Men',
    sku: 'APX-MOC-001',
    purchasePrice: 2850,
    sellingPrice: 4490,
    minAlert: 4,
    image:
      'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=400&auto=format&fit=crop&q=60',
    variants: [
      { id: 'v1-40-blk', color: 'Black', size: '40', qty: 5, barcode: '8801001040' },
      { id: 'v1-41-blk', color: 'Black', size: '41', qty: 9, barcode: '8801001041' },
      { id: 'v1-42-blk', color: 'Black', size: '42', qty: 3, barcode: '8801001042' },
      { id: 'v1-41-brn', color: 'Brown', size: '41', qty: 6, barcode: '8801001043' },
      { id: 'v1-42-brn', color: 'Brown', size: '42', qty: 0, barcode: '8801001044' },
    ],
  },
  {
    brand: 'Bata',
    model: 'Comfit Walk Sneaker',
    category: 'Casual',
    gender: 'Men',
    sku: 'BTA-CMF-992',
    purchasePrice: 1650,
    sellingPrice: 2799,
    minAlert: 6,
    image:
      'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=400&auto=format&fit=crop&q=60',
    variants: [
      { id: 'v2-39-nvy', color: 'Navy', size: '39', qty: 4, barcode: '8802002039' },
      { id: 'v2-40-nvy', color: 'Navy', size: '40', qty: 11, barcode: '8802002040' },
      { id: 'v2-41-nvy', color: 'Navy', size: '41', qty: 2, barcode: '8802002041' },
      { id: 'v2-40-gry', color: 'Grey', size: '40', qty: 7, barcode: '8802002042' },
    ],
  },
  {
    brand: 'Lotto',
    model: 'SpeedTech Running Shoes',
    category: 'Sports',
    gender: 'Unisex',
    sku: 'LTO-SPD-704',
    purchasePrice: 2150,
    sellingPrice: 3590,
    minAlert: 5,
    image:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&auto=format&fit=crop&q=60',
    variants: [
      { id: 'v3-38-red', color: 'Red/Black', size: '38', qty: 3, barcode: '8803003038' },
      { id: 'v3-40-red', color: 'Red/Black', size: '40', qty: 8, barcode: '8803003040' },
      { id: 'v3-41-blk', color: 'All Black', size: '41', qty: 10, barcode: '8803003041' },
      { id: 'v3-42-blk', color: 'All Black', size: '42', qty: 1, barcode: '8803003042' },
    ],
  },
  {
    brand: 'Nike',
    model: 'Air Max Revolution',
    category: 'Sports',
    gender: 'Women',
    sku: 'NKE-AIR-102',
    purchasePrice: 5100,
    sellingPrice: 8990,
    minAlert: 3,
    image:
      'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=400&auto=format&fit=crop&q=60',
    variants: [
      { id: 'v4-36-pnk', color: 'White/Pink', size: '36', qty: 2, barcode: '8804004036' },
      { id: 'v4-37-pnk', color: 'White/Pink', size: '37', qty: 6, barcode: '8804004037' },
      { id: 'v4-38-pnk', color: 'White/Pink', size: '38', qty: 4, barcode: '8804004038' },
    ],
  },
];

const INITIAL_CUSTOMERS = [
  { name: 'Tariqul Islam', phone: '01715-442211', area: 'GEC Circle, Chattogram', tag: 'Trusted', due: 1490, totalSpent: 12480 },
  { name: 'Farhana Akter', phone: '01819-778899', area: 'Agrabad, Chattogram', tag: 'Permanent', due: 0, totalSpent: 8990 },
  { name: 'Mahmudul Hasan', phone: '01678-112233', area: 'Halishahar, Chattogram', tag: 'Trusted', due: 2200, totalSpent: 16200 },
  { name: 'Walk-in Customer', phone: '01700-000000', area: 'Store Counter', tag: 'Walk-in', due: 0, totalSpent: 34500 },
];

const PAYMENT_METHODS = ['Cash', 'bKash', 'Nagad', 'Card', 'Bank', 'Due'];

export default function App() {
  const [user, setUser] = useState(null);
  const [seeded, setSeeded] = useState(false);

  const [activeTab, setActiveTab] = useState('pos');
  const [role, setRole] = useState('Manager');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingQueue, setPendingQueue] = useState([]);

  const [shoes, setShoes] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);

  // Quick Add Shoe modal (for adding photo/model to live Firestore)
  const [addShoeOpen, setAddShoeOpen] = useState(false);
  const [newShoe, setNewShoe] = useState({
    brand: 'Apex',
    model: '',
    category: 'Casual',
    sku: '',
    purchasePrice: '',
    sellingPrice: '',
    color: 'Black',
    size: '41',
    qty: '5',
    barcode: '',
    image: '',
  });

  // POS & checkout state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeShoeForVariants, setActiveShoeForVariants] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [discountType, setDiscountType] = useState('fixed');
  const [discountInput, setDiscountInput] = useState('');
  const [splitPayments, setSplitPayments] = useState([{ method: 'Cash', amount: '' }]);

  const [receiptSale, setReceiptSale] = useState(null);
  const [repaymentCustomer, setRepaymentCustomer] = useState(null);
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentMethod, setRepaymentMethod] = useState('bKash');
  const [banner, setBanner] = useState(null);

  const notify = (text, tone = 'success') => setBanner({ id: Date.now(), text, tone });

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
    const uShoes = onSnapshot(query(collection(db, 'shoes'), orderBy('sku')), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, variants: [], ...d.data() }));
      setShoes(list);
      if (list.length === 0 && !seeded) {
        setSeeded(true);
        INITIAL_SHOES.forEach((s) => addDoc(collection(db, 'shoes'), { ...s, createdAt: serverTimestamp() }));
      }
    });

    const uCust = onSnapshot(collection(db, 'customers'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCustomers(list);
      if (list.length > 0 && !selectedCustomerId) {
        const walk = list.find((c) => c.name === 'Walk-in Customer') || list[0];
        setSelectedCustomerId(walk.id);
      }
      if (list.length === 0 && !seeded) {
        setSeeded(true);
        INITIAL_CUSTOMERS.forEach((c) => addDoc(collection(db, 'customers'), c));
      }
    });

    const uSales = onSnapshot(query(collection(db, 'sales'), orderBy('createdAt', 'desc')), (snap) => {
      setSales(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      uShoes();
      uCust();
      uSales();
    };
  }, [user, seeded, selectedCustomerId]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 360;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        setNewShoe((p) => ({ ...p, image: canvas.toDataURL('image/jpeg', 0.72) }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleCreateShoe = async (e) => {
    e.preventDefault();
    if (!newShoe.model.trim() || !newShoe.sellingPrice) return;
    const docData = {
      brand: newShoe.brand.trim() || 'Rakib',
      model: newShoe.model.trim(),
      category: newShoe.category,
      gender: 'Unisex',
      sku: newShoe.sku.trim() || `RKB-${Date.now().toString().slice(-4)}`,
      purchasePrice: Number(newShoe.purchasePrice) || 0,
      sellingPrice: Number(newShoe.sellingPrice) || 0,
      minAlert: 3,
      image:
        newShoe.image ||
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&auto=format&fit=crop&q=60',
      variants: [
        {
          id: `v-${Date.now()}`,
          color: newShoe.color.trim() || 'Black',
          size: newShoe.size.trim() || '41',
          qty: Math.max(0, Number(newShoe.qty) || 0),
          barcode: newShoe.barcode.trim() || `880${Date.now().toString().slice(-7)}`,
        },
      ],
      createdAt: serverTimestamp(),
    };
    await addDoc(collection(db, 'shoes'), docData);
    setNewShoe({
      brand: 'Apex',
      model: '',
      category: 'Casual',
      sku: '',
      purchasePrice: '',
      sellingPrice: '',
      color: 'Black',
      size: '41',
      qty: '5',
      barcode: '',
      image: '',
    });
    setAddShoeOpen(false);
    notify('নতুন জুতা ও ভ্যারিয়েন্ট স্টকে যুক্ত হয়েছে।');
  };

  const filteredShoes = useMemo(() => {
    return shoes.filter((s) => {
      const matchesCat = selectedCategory === 'All' || s.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesCat;
      const matchesBasic =
        (s.brand || '').toLowerCase().includes(q) ||
        (s.model || '').toLowerCase().includes(q) ||
        (s.sku || '').toLowerCase().includes(q);
      const matchesVariant = (s.variants || []).some(
        (v) =>
          (v.barcode || '').toLowerCase().includes(q) ||
          (v.size || '').toLowerCase().includes(q) ||
          (v.color || '').toLowerCase().includes(q)
      );
      return matchesCat && (matchesBasic || matchesVariant);
    });
  }, [shoes, searchQuery, selectedCategory]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.qty, 0), [cart]);
  const discountAmount = useMemo(() => {
    const raw = Number(discountInput) || 0;
    if (raw <= 0 || subtotal <= 0) return 0;
    if (discountType === 'percent') {
      return Math.min(subtotal, Math.round((subtotal * Math.min(100, raw)) / 100));
    }
    return Math.min(subtotal, raw);
  }, [discountInput, discountType, subtotal]);
  const grandTotal = Math.max(0, subtotal - discountAmount);
  const totalTendered = useMemo(
    () => splitPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [splitPayments]
  );
  const calculatedDue = Math.max(0, grandTotal - totalTendered);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || customers[0] || { id: 'walkin', name: 'Walk-in Customer', phone: '01700-000000', due: 0 },
    [customers, selectedCustomerId]
  );

  const addVariantToCart = (shoe, variant) => {
    if (variant.qty <= 0) {
      notify(`${shoe.model} (${variant.color}, Sz ${variant.size}) স্টকে নেই।`, 'error');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.variantId === variant.id);
      if (idx > -1) {
        const cur = prev[idx];
        if (cur.qty + 1 > variant.qty) {
          notify(`Size ${variant.size} এ মাত্র ${variant.qty} জোড়া আছে।`, 'error');
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...cur, qty: cur.qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          shoeId: shoe.id,
          variantId: variant.id,
          brand: shoe.brand,
          model: shoe.model,
          color: variant.color,
          size: variant.size,
          price: shoe.sellingPrice,
          cost: shoe.purchasePrice,
          maxQty: variant.qty,
          barcode: variant.barcode,
          qty: 1,
        },
      ];
    });
    setActiveShoeForVariants(null);
    notify(`কার্টে যুক্ত হয়েছে: ${shoe.brand} ${shoe.model} • ${variant.color} Sz ${variant.size}`);
  };

  const handleSimulateScan = () => {
    const sampleBarcodes = ['8801001041', '8802002040', '8803003041', '8804004037'];
    const target = searchQuery.trim() || sampleBarcodes[sales.length % sampleBarcodes.length];
    for (const shoe of shoes) {
      const v = (shoe.variants || []).find(
        (vr) => (vr.barcode || '').toLowerCase() === target.toLowerCase() || (shoe.sku || '').toLowerCase() === target.toLowerCase()
      );
      if (v) {
        addVariantToCart(shoe, v);
        setSearchQuery('');
        return;
      }
    }
    notify(`বারকোড "${target}" পাওয়া যায়নি।`, 'error');
  };

  const adjustCartQty = (variantId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variantId !== variantId) return item;
          const next = item.qty + delta;
          if (next > item.maxQty) return item;
          return next > 0 ? { ...item, qty: next } : null;
        })
        .filter(Boolean)
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return notify('কার্ট খালি।', 'error');
    if (calculatedDue > 0 && selectedCustomer.name === 'Walk-in Customer') {
      return notify('বাকি রাখতে হলে কাস্টমার সিলেক্ট করুন।', 'error');
    }

    const effectivePayments =
      totalTendered === 0 && grandTotal > 0
        ? [{ method: splitPayments[0]?.method || 'Cash', amount: grandTotal }]
        : splitPayments.filter((p) => (Number(p.amount) || 0) > 0).map((p) => ({ method: p.method, amount: Number(p.amount) }));

    const paidAmt = totalTendered === 0 && grandTotal > 0 ? grandTotal : Math.min(grandTotal, totalTendered);
    const dueAmt = Math.max(0, grandTotal - paidAmt);
    if (dueAmt > 0) effectivePayments.push({ method: 'Due', amount: dueAmt });

    const invoiceNo = `INV-CTG-${1043 + sales.length}`;
    const newSale = {
      invoiceNo,
      createdAt: new Date().toISOString(),
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerPhone: selectedCustomer.phone,
      cashier: `${role} Mode`,
      role,
      items: cart.map(({ maxQty, ...rest }) => rest),
      subtotal,
      discount: discountAmount,
      total: grandTotal,
      paid: paidAmt,
      due: dueAmt,
      payments: effectivePayments,
      synced: isOnline,
    };

    // Deduct variant stock in Firestore
    for (const shoe of shoes) {
      const touched = (shoe.variants || []).some((v) => cart.some((c) => c.variantId === v.id));
      if (touched) {
        const updatedVariants = shoe.variants.map((v) => {
          const sold = cart.find((c) => c.variantId === v.id);
          return sold ? { ...v, qty: Math.max(0, v.qty - sold.qty) } : v;
        });
        await updateDoc(doc(db, 'shoes', shoe.id), { variants: updatedVariants });
      }
    }

    await addDoc(collection(db, 'sales'), newSale);

    if (selectedCustomer.id && selectedCustomer.id !== 'walkin') {
      await updateDoc(doc(db, 'customers', selectedCustomer.id), {
        due: (Number(selectedCustomer.due) || 0) + dueAmt,
        totalSpent: (Number(selectedCustomer.totalSpent) || 0) + grandTotal,
      });
    }

    if (!isOnline) setPendingQueue((q) => [...q, invoiceNo]);

    setCart([]);
    setDiscountInput('');
    setSplitPayments([{ method: 'Cash', amount: '' }]);
    setCartOpen(false);
    setReceiptSale(newSale);
    notify(`বিল ${invoiceNo} সম্পন্ন হয়েছে।`);
  };

  const quickAdjustVariantStock = async (shoe, variantId, delta) => {
    if (role === 'Cashier') {
      return notify('Cashier স্টক বদলাতে পারে না; Manager/Admin দিন।', 'error');
    }
    const updatedVariants = (shoe.variants || []).map((v) =>
      v.id === variantId ? { ...v, qty: Math.max(0, v.qty + delta) } : v
    );
    await updateDoc(doc(db, 'shoes', shoe.id), { variants: updatedVariants });
  };

  const handleSaveRepayment = async () => {
    const amt = Number(repaymentAmount);
    if (!repaymentCustomer || !amt || amt <= 0) return notify('সঠিক টাকা দিন।', 'error');
    if (amt > repaymentCustomer.due) return notify(`বাকির চেয়ে বেশি হবে না (৳${repaymentCustomer.due})।`, 'error');

    await updateDoc(doc(db, 'customers', repaymentCustomer.id), {
      due: (Number(repaymentCustomer.due) || 0) - amt,
    });
    notify(`${repaymentCustomer.name}-এর কাছ থেকে ৳${amt.toLocaleString()} জমা নেওয়া হয়েছে।`);
    setRepaymentCustomer(null);
    setRepaymentAmount('');
  };

  const totalSalesBdt = useMemo(() => sales.reduce((s, x) => s + (Number(x.total) || 0), 0), [sales]);
  const totalDueBdt = useMemo(() => customers.reduce((s, c) => s + (Number(c.due) || 0), 0), [customers]);
  const totalPairsInStock = useMemo(
    () => shoes.reduce((s, sh) => s + (sh.variants || []).reduce((vs, v) => vs + (Number(v.qty) || 0), 0), 0),
    [shoes]
  );
  const grossProfitBdt = useMemo(
    () =>
      sales.reduce((s, sl) => {
        const cogs = (sl.items || []).reduce((cs, it) => cs + (Number(it.cost) || 0) * (Number(it.qty) || 0), 0);
        return s + ((Number(sl.total) || 0) - cogs);
      }, 0),
    [sales]
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-slate-900 flex flex-col relative shadow-2xl border-x border-slate-800">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-sm font-extrabold leading-tight text-white flex items-center gap-1.5">
                <span>Rakib Shoe POS</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {role}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">Chattogram • BDT (৳)</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOnline((v) => !v)}
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 border shrink-0 ${
              isOnline
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isOnline ? 'Live' : `Offline (${pendingQueue.length})`}</span>
          </button>
        </header>

        {banner && (
          <div
            className={`mx-3 mt-2.5 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
              banner.tone === 'error'
                ? 'bg-rose-950/80 border-rose-500/50 text-rose-200'
                : 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-3.5 pt-3 pb-28 space-y-3.5">
          {activeTab === 'pos' && (
            <>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search shoe, SKU, size or barcode..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSimulateScan}
                  className="bg-emerald-500 text-slate-950 font-bold px-3 py-2.5 rounded-xl text-xs flex items-center gap-1.5 shrink-0"
                >
                  <ScanBarcode className="w-4 h-4" />
                  <span>Scan</span>
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {['All', 'Formal', 'Casual', 'Sports'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border ${
                      selectedCategory === cat
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredShoes.map((shoe) => {
                  const totalPairs = (shoe.variants || []).reduce((s, v) => s + (Number(v.qty) || 0), 0);
                  const sizes = (shoe.variants || []).filter((v) => v.qty > 0).map((v) => v.size).join(', ');
                  return (
                    <div key={shoe.id} className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-3 flex items-center gap-3">
                      <img src={shoe.image} alt={shoe.model} className="w-16 h-16 rounded-xl object-cover bg-slate-950 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-emerald-400">
                            {shoe.brand} • {shoe.category}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-700 text-slate-200">
                            {totalPairs} pairs
                          </span>
                        </div>
                        <div className="font-bold text-sm text-white truncate mt-0.5">{shoe.model}</div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          Sizes: {sizes || 'None'} • {shoe.sku}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm font-black text-emerald-400">৳{Number(shoe.sellingPrice || 0).toLocaleString()}</span>
                          <button
                            type="button"
                            disabled={totalPairs === 0}
                            onClick={() => setActiveShoeForVariants(shoe)}
                            className="bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <span>Pick Size</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-3">
              <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Total Stock Across Variants</div>
                  <div className="text-lg font-black text-white">{totalPairsInStock} Pairs</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddShoeOpen(true)}
                  className="bg-emerald-500 text-slate-950 font-extrabold text-xs px-3 py-2 rounded-xl flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Shoe
                </button>
              </div>

              {shoes.map((shoe) => (
                <div key={shoe.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-emerald-400">{shoe.brand} • {shoe.sku}</div>
                      <div className="text-sm font-extrabold text-white">{shoe.model}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-emerald-400">৳{Number(shoe.sellingPrice || 0).toLocaleString()}</div>
                      {role !== 'Cashier' && (
                        <div className="text-[10px] text-slate-400">Cost: ৳{Number(shoe.purchasePrice || 0).toLocaleString()}</div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(shoe.variants || []).map((v) => (
                      <div key={v.id} className="rounded-xl p-2.5 border bg-slate-900 border-slate-700 text-xs flex items-center justify-between">
                        <div>
                          <div className="font-bold">{v.color} • <span className="text-emerald-400">Sz {v.size}</span></div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{v.qty} pairs</div>
                        </div>
                        {role !== 'Cashier' && (
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => quickAdjustVariantStock(shoe, v.id, -1)} className="w-6 h-6 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center">
                              <Minus className="w-3 h-3" />
                            </button>
                            <button type="button" onClick={() => quickAdjustVariantStock(shoe, v.id, 1)} className="w-6 h-6 rounded-lg bg-emerald-500 text-slate-950 font-bold flex items-center justify-center">
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'customers' && (
            <div className="space-y-3">
              <div className="bg-rose-950/30 border border-rose-500/30 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-rose-200/80">Total Customer Due (Baki)</div>
                  <div className="text-lg font-black text-rose-300">৳{totalDueBdt.toLocaleString()}</div>
                </div>
                <Users className="w-6 h-6 text-rose-400" />
              </div>
              {customers.map((cust) => (
                <div key={cust.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-sm text-white">{cust.name} <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-emerald-300">{cust.tag || 'Customer'}</span></div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3" /> {cust.phone}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" /> {cust.area}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Due</div>
                      <div className={`text-sm font-black ${cust.due > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>৳{Number(cust.due || 0).toLocaleString()}</div>
                    </div>
                  </div>
                  {cust.due > 0 && (
                    <div className="pt-2 border-t border-slate-700/70 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setRepaymentCustomer(cust);
                          setRepaymentAmount(String(cust.due));
                        }}
                        className="bg-emerald-500 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs"
                      >
                        Collect Due
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'sales' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3">
                  <div className="text-[11px] text-slate-400">Total Sales</div>
                  <div className="text-base font-black text-emerald-400 mt-0.5">৳{totalSalesBdt.toLocaleString()}</div>
                </div>
                <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3">
                  <div className="text-[11px] text-slate-400">{role === 'Cashier' ? 'Invoices' : 'Gross Profit'}</div>
                  <div className="text-base font-black text-white mt-0.5">
                    {role === 'Cashier' ? `${sales.length} Bills` : `৳${grossProfitBdt.toLocaleString()}`}
                  </div>
                </div>
              </div>
              {sales.map((sale) => (
                <div key={sale.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-emerald-400">{sale.invoiceNo || sale.id}</span>
                    <span className="text-xs font-black text-white">৳{Number(sale.total || 0).toLocaleString()}</span>
                  </div>
                  <div className="text-xs text-slate-300">{sale.customerName}</div>
                  <div className="pt-2 border-t border-slate-700/70 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Paid: ৳{Number(sale.paid || 0).toLocaleString()}</span>
                    <button type="button" onClick={() => setReceiptSale(sale)} className="bg-slate-700 text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5 text-emerald-400" /> Receipt
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'more' && (
            <div className="space-y-3">
              <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Active Staff Role
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['Admin', 'Manager', 'Cashier'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                        role === r ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <button type="button" onClick={() => notify('Firestore live sync active.')} className="w-full bg-emerald-500 text-slate-950 font-extrabold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4" /> Sync Status Check
              </button>
            </div>
          )}
        </main>

        {/* Floating Cart Bar */}
        {cartCount > 0 && activeTab === 'pos' && (
          <div className="fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-md px-3.5 z-20">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full bg-emerald-500 text-slate-950 rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between font-extrabold"
            >
              <span className="text-xs bg-slate-950 text-emerald-400 px-2.5 py-1 rounded-full">{cartCount} Pairs</span>
              <span className="text-sm">Checkout • ৳{grandTotal.toLocaleString()}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Bottom Nav */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-slate-900/95 backdrop-blur border-t border-slate-800 grid grid-cols-5 z-20">
          <BottomNavBtn label="POS" icon={ShoppingBag} active={activeTab === 'pos'} onClick={() => setActiveTab('pos')} />
          <BottomNavBtn label="Stock" icon={Package} active={activeTab === 'inventory'} onClick={() => setActiveTab('inventory')} />
          <BottomNavBtn label="Due" icon={Users} active={activeTab === 'customers'} badge={totalDueBdt > 0 ? '!' : null} onClick={() => setActiveTab('customers')} />
          <BottomNavBtn label="Sales" icon={Receipt} active={activeTab === 'sales'} onClick={() => setActiveTab('sales')} />
          <BottomNavBtn label="More" icon={MoreHorizontal} active={activeTab === 'more'} onClick={() => setActiveTab('more')} />
        </nav>

        {/* Variant Picker Modal */}
        {activeShoeForVariants && (
          <div className="fixed inset-0 z-40 bg-black/75 flex items-end justify-center">
            <div className="w-full max-w-md bg-slate-900 border-t border-slate-700 rounded-t-3xl p-4 space-y-3 max-h-[82vh] overflow-y-auto">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold text-emerald-400">{activeShoeForVariants.brand} • ৳{activeShoeForVariants.sellingPrice}</div>
                  <h3 className="text-base font-extrabold text-white">{activeShoeForVariants.model}</h3>
                </div>
                <button type="button" onClick={() => setActiveShoeForVariants(null)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                {(activeShoeForVariants.variants || []).map((v) => (
                  <div key={v.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-white">{v.color} • <span className="text-emerald-400">Size {v.size}</span></div>
                      <div className="text-[11px] text-slate-400">BC: {v.barcode} • {v.qty} in stock</div>
                    </div>
                    <button type="button" disabled={v.qty <= 0} onClick={() => addVariantToCart(activeShoeForVariants, v)} className="bg-emerald-500 disabled:bg-slate-700 text-slate-950 font-extrabold text-xs px-3.5 py-2 rounded-xl">
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Add Shoe Modal */}
        {addShoeOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center">
            <form onSubmit={handleCreateShoe} className="w-full max-w-md bg-slate-900 border-t border-slate-700 rounded-t-3xl p-4 space-y-2.5 max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Add Shoe Variant</h3>
                <button type="button" onClick={() => setAddShoeOpen(false)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Brand" value={newShoe.brand} onChange={(e) => setNewShoe({ ...newShoe, brand: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <select value={newShoe.category} onChange={(e) => setNewShoe({ ...newShoe, category: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                  <option>Formal</option><option>Casual</option><option>Sports</option>
                </select>
              </div>
              <input required placeholder="Model Name" value={newShoe.model} onChange={(e) => setNewShoe({ ...newShoe, model: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Cost ৳" value={newShoe.purchasePrice} onChange={(e) => setNewShoe({ ...newShoe, purchasePrice: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <input required type="number" placeholder="Sell ৳" value={newShoe.sellingPrice} onChange={(e) => setNewShoe({ ...newShoe, sellingPrice: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input placeholder="Color" value={newShoe.color} onChange={(e) => setNewShoe({ ...newShoe, color: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <input placeholder="Size" value={newShoe.size} onChange={(e) => setNewShoe({ ...newShoe, size: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                <input type="number" placeholder="Qty" value={newShoe.qty} onChange={(e) => setNewShoe({ ...newShoe, qty: e.target.value })} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <input placeholder="Barcode" value={newShoe.barcode} onChange={(e) => setNewShoe({ ...newShoe, barcode: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              <input type="file" accept="image/*" onChange={handleImageUpload} className="w-full text-xs text-slate-300" />
              <button type="submit" className="w-full bg-emerald-500 text-slate-950 font-black py-2.5 rounded-xl text-xs">Save to Live Stock</button>
            </form>
          </div>
        )}

        {/* Checkout Modal */}
        {cartOpen && (
          <div className="fixed inset-0 z-40 bg-black/75 flex items-end justify-center">
            <div className="w-full max-w-md bg-slate-900 border-t border-slate-700 rounded-t-3xl p-4 space-y-3 max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Quick Checkout (BDT)</h3>
                <button type="button" onClick={() => setCartOpen(false)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.variantId} className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-white">{item.brand} {item.model}</div>
                      <div className="text-[11px] text-slate-400">{item.color} • Sz {item.size} • ৳{item.price}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => adjustCartQty(item.variantId, -1)} className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-600 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-xs font-extrabold w-5 text-center">{item.qty}</span>
                      <button type="button" onClick={() => adjustCartQty(item.variantId, 1)} className="w-7 h-7 rounded-lg bg-emerald-500 text-slate-950 font-bold flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <select value={selectedCustomerId} onChange={(e) => setSelectedCustomerId(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} {c.due > 0 ? `(Due ৳${c.due})` : ''}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white">
                  <option value="fixed">Discount (৳)</option>
                  <option value="percent">Discount (%)</option>
                </select>
                <input type="number" min="0" value={discountInput} onChange={(e) => setDiscountInput(e.target.value)} placeholder="0" className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold" />
              </div>
              {splitPayments.map((sp, idx) => (
                <div key={idx} className="flex gap-2">
                  <select value={sp.method} onChange={(e) => setSplitPayments((prev) => prev.map((r, i) => (i === idx ? { ...r, method: e.target.value } : r)))} className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white">
                    {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                  <input type="number" min="0" value={sp.amount} onChange={(e) => setSplitPayments((prev) => prev.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))} placeholder={`৳${grandTotal}`} className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold" />
                  {splitPayments.length > 1 && <button type="button" onClick={() => setSplitPayments((p) => p.filter((_, i) => i !== idx))} className="p-2 text-rose-400"><Trash2 className="w-4 h-4" /></button>}
                </div>
              ))}
              <button type="button" onClick={() => setSplitPayments((p) => [...p, { method: 'bKash', amount: '' }])} className="text-emerald-400 text-xs font-bold">+ Split Payment</button>
              <button type="button" onClick={handleCheckout} className="w-full bg-emerald-500 text-slate-950 font-black py-3 rounded-2xl text-sm">
                Complete Sale • ৳{grandTotal.toLocaleString()}
              </button>
            </div>
          </div>
        )}

        {/* 48mm Receipt Modal */}
        {receiptSale && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="w-full max-w-xs bg-slate-900 border border-slate-700 rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5"><Printer className="w-4 h-4" /> 48mm Receipt</span>
                <button type="button" onClick={() => setReceiptSale(null)} className="p-1 rounded-lg bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
              </div>
              <div className="bg-white text-slate-950 font-mono text-[11px] p-3 rounded-xl space-y-1.5">
                <div className="text-center border-b border-dashed border-slate-400 pb-1">
                  <div className="font-black text-xs">RAKIB SHOE STORE</div>
                  <div className="text-[10px]">Chattogram • {receiptSale.invoiceNo}</div>
                </div>
                {(receiptSale.items || []).map((it, i) => (
                  <div key={i} className="flex justify-between text-[10px]">
                    <span>{it.brand} {it.model} ({it.color} Sz:{it.size}) x{it.qty}</span>
                    <span>৳{(it.price * it.qty).toLocaleString()}</span>
                  </div>
                ))}
                <div className="border-t border-dashed border-slate-400 pt-1 flex justify-between font-black">
                  <span>TOTAL</span><span>৳{Number(receiptSale.total || 0).toLocaleString()}</span>
                </div>
                {Number(receiptSale.due) > 0 && (
                  <div className="flex justify-between text-rose-700 font-bold">
                    <span>DUE</span><span>৳{Number(receiptSale.due).toLocaleString()}</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => window.print()} className="bg-emerald-500 text-slate-950 font-extrabold py-2 rounded-xl text-xs flex items-center justify-center gap-1"><Printer className="w-3.5 h-3.5" /> Print</button>
                <button type="button" onClick={() => navigator.share?.({ title: receiptSale.invoiceNo, text: `Total ৳${receiptSale.total}` }).catch(() => {})} className="bg-slate-800 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1 border border-slate-700"><Share2 className="w-3.5 h-3.5" /> Share</button>
                <button type="button" onClick={() => navigator.clipboard?.writeText(`${receiptSale.invoiceNo} ৳${receiptSale.total}`)} className="bg-slate-800 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1 border border-slate-700"><Copy className="w-3.5 h-3.5" /> Copy</button>
              </div>
            </div>
          </div>
        )}

        {/* Due Collection Modal */}
        {repaymentCustomer && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center">
            <div className="w-full max-w-md bg-slate-900 border-t border-slate-700 rounded-t-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Collect Due • {repaymentCustomer.name}</h3>
                <button type="button" onClick={() => setRepaymentCustomer(null)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
              </div>
              <input type="number" value={repaymentAmount} onChange={(e) => setRepaymentAmount(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-bold" />
              <select value={repaymentMethod} onChange={(e) => setRepaymentMethod(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white">
                {['Cash', 'bKash', 'Nagad', 'Bank', 'Card'].map((m) => <option key={m}>{m}</option>)}
              </select>
              <button type="button" onClick={handleSaveRepayment} className="w-full bg-emerald-500 text-slate-950 font-black py-3 rounded-2xl text-sm">Confirm Repayment</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BottomNavBtn({ label, icon: Icon, active, onClick, badge }) {
  return (
    <button type="button" onClick={onClick} className={`py-2.5 flex flex-col items-center justify-center gap-1 relative ${active ? 'text-emerald-400 font-extrabold' : 'text-slate-400 font-semibold'}`}>
      <div className="relative">
        <Icon className="w-5 h-5" />
        {badge && <span className="-top-1.5 -right-2.5 absolute min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">{badge}</span>}
      </div>
      <span className="text-[11px] leading-none">{label}</span>
    </button>
  );
}
