import { useEffect, useState } from "react";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  deleteDoc,
  doc
} from "firebase/firestore";
import { auth, db } from "./firebase";

export default function App() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) setUser(u);
      else signInAnonymously(auth).catch(console.error);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "stores", "rakib-shoe-store", "products"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim() || !price) return;
    await addDoc(collection(db, "stores", "rakib-shoe-store", "products"), {
      name: name.trim(),
      price: Number(price),
      size: size.trim() || "N/A",
      createdAt: serverTimestamp(),
    });
    setName("");
    setPrice("");
    setSize("");
  };

  const handleDelete = async (id) => {
    await deleteDoc(doc(db, "stores", "rakib-shoe-store", "products", id));
  };

  return (
    <div style={{ maxWidth: 600, margin: "0 auto", padding: 20, fontFamily: "sans-serif" }}>
      <h1 style={{ textAlign: "center", marginBottom: 4 }}>Rakib Shoe Store</h1>
      <p style={{ textAlign: "center", color: "#555", marginTop: 0 }}>
        Real-time Inventory & Sales {user ? "🟢 Live" : "⏳ Connecting..."}
      </p>

      <form onSubmit={handleAdd} style={{ display: "grid", gap: 10, marginBottom: 24 }}>
        <input
          placeholder="জুতার নাম (যেমন: Bata Loafer)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ padding: 10, borderRadius: 6, border: "1px solid #ccc" }}
        />
        <div style={{ display: "flex", gap: 10 }}>
          <input
            type="number"
            placeholder="দাম (টাকা)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            style={{ flex: 1, padding: 10, borderRadius: 6, border: "1px solid #ccc" }}
          />
          <input
            placeholder="সাইজ (যেমন: 41)"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            style={{ flex: 1, padding: 10, borderRadius: 6, border: "1px solid #ccc" }}
          />
        </div>
        <button
          type="submit"
          style={{
            padding: 12,
            background: "#111",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
            fontWeight: "bold",
          }}
        >
          স্টকে যোগ করুন
        </button>
      </form>

      <div style={{ display: "grid", gap: 10 }}>
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: 12,
              border: "1px solid #eee",
              borderRadius: 8,
              background: "#fafafa",
            }}
          >
            <div>
              <strong>{item.name}</strong>
              <div style={{ fontSize: 13, color: "#666" }}>
                সাইজ: {item.size} | দাম: ৳{item.price}
              </div>
            </div>
            <button
              onClick={() => handleDelete(item.id)}
              style={{
                background: "#e53935",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "6px 10px",
                cursor: "pointer",
              }}
            >
              মুছুন
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <p style={{ textAlign: "center", color: "#888" }}>এখনো কোনো প্রোডাক্ট যোগ করা হয়নি।</p>
        )}
      </div>
    </div>
  );
}
