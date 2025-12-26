"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HeaderCategory from "@/components/HeaderCategory";
import { formatRp } from "@/utils/format";
import FloatingCartButton from "@/components/FloatingCartButton";
import Swal from "sweetalert2";

import { db } from "@/app/firebaseConfig";
import { collection, onSnapshot, getDocs } from "firebase/firestore";

export default function OrderPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  /** ==== States ==== */
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedCategory, setSelectedCategory] = useState("SEMUA");
  const [tables, setTables] = useState<{ id: string; name: string; type: string }[]>([]);
  const [isTableModalOpen, setTableModalOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [bestsellers, setBestsellers] = useState<{ name: string; count: number }[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  const mode = searchParams.get("mode");
  const tableFromURL = searchParams.get("table");

  /** ==== Utility Cart ==== */
  const saveCartToLocalStorage = (cart: Record<string, number>) => {
    const cartData = Object.entries(cart).map(([id, qty]) => {
      const item = items.find((i) => i.id === id);
      return { id, name: item?.name, price: item?.price, qty };
    });
    localStorage.setItem("cart", JSON.stringify(cartData));
  };

  const addToCart = (id: string) => {
    setCart((c) => {
      const newCart = { ...c, [id]: (c[id] || 0) + 1 };
      saveCartToLocalStorage(newCart);
      return newCart;
    });
  };

  const removeFromCart = (id: string) => {
    setCart((c) => {
      const newCart = { ...c };
      if (!newCart[id]) return newCart;
      newCart[id]--;
      if (newCart[id] <= 0) delete newCart[id];
      saveCartToLocalStorage(newCart);
      return newCart;
    });
  };

  /** ==== Fetch Menu Real-Time ==== */
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "menus"), (snapshot) => {
      setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  /** ==== Fetch Tables ==== */
  useEffect(() => {
    const getTables = async () => {
      const snap = await getDocs(collection(db, "tables"));
      setTables(
        snap.docs.map((doc) => {
          const d = doc.data() as any;
          return { id: doc.id, name: d.name || "", type: d.type || "Indoor" };
        })
      );
    };
    getTables();
  }, []);

  /** ==== Validate Dine-in Table ==== */
  useEffect(() => {
    if (mode !== "dinein" || tables.length === 0) return;

    const fullNames = tables.map((t) => `${t.type} ${t.name}`);

    if (tableFromURL && fullNames.includes(tableFromURL)) {
      setTableNumber(tableFromURL);
    } else if (tableFromURL) {
      Swal.fire({
        icon: "error",
        title: "Nomor Meja Tidak Valid",
        text: `Meja "${tableFromURL}" tidak tersedia.`,
      }).then(() => {
        router.push("/order?mode=dinein");
        setTableModalOpen(true);
      });
    } else {
      setTableModalOpen(true);
    }
  }, [mode, tableFromURL, tables]);

  const handleExitTable = () => {
    Swal.fire({
      title: "Keluar dari Dine-in?",
      text: "Apakah Anda yakin ingin keluar atau ganti meja?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      confirmButtonText: "Keluar",
    }).then((res) => {
      if (res.isConfirmed) {
        setTableNumber("");
        router.push("/order?mode=dinein");
        setTableModalOpen(true);
      }
    });
  };

  /** ==== Fetch Categories ==== */
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "categories"), (snap) => {
      const cats = snap.docs
        .map((doc) => {
          const d = doc.data() as any;
          return { name: d.name || "", order: d.order ?? 9999 };
        })
        .sort((a, b) => a.order - b.order)
        .map((c) => c.name);

      setCategories(cats);
    });

    return () => unsub();
  }, []);

  /** ==== Fetch Best Seller ==== */
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "orders"), (snap) => {
      const countMap: Record<string, number> = {};

      snap.docs.forEach((doc) => {
        const d = doc.data();
        if (d.status === "pesanan selesai") {
          d.items?.forEach((it: any) => {
            countMap[it.name] = (countMap[it.name] || 0) + it.qty;
          });
        }
      });

      const top5 = Object.entries(countMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      setBestsellers(top5);
      setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => unsub();
  }, []);

  /** ==== Filter Menu ==== */
  const filteredItems = useMemo(() => {
    if (selectedCategory === "SEMUA") {
      return [...items].sort((a, b) => {
        const iA = categories.indexOf(a.category || "");
        const iB = categories.indexOf(b.category || "");
        if (iA === -1 && iB === -1) return 0;
        if (iA === -1) return 1;
        if (iB === -1) return -1;
        return iA - iB;
      });
    }
    return items.filter(
      (i) => i.category?.toUpperCase() === selectedCategory.toUpperCase()
    );
  }, [items, selectedCategory, categories]);

  /** ==== Cart Computation ==== */
  const cartEntries = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => {
          const item = items.find((i) => i.id === id);
          return item ? { item, qty } : null;
        })
        .filter(Boolean) as { item: any; qty: number }[],
    [cart, items]
  );

  const total = cartEntries.reduce((sum, e) => sum + e.item.price * e.qty, 0);
  const count = cartEntries.reduce((sum, e) => sum + e.qty, 0);

  /** ==== Load Cart ==== */
  useEffect(() => {
    const cached = localStorage.getItem("cart");
    if (!cached) return;

    try {
      const parsed = JSON.parse(cached);
      const map: Record<string, number> = {};
      parsed.forEach((i: any) => (map[i.id] = i.qty));
      setCart(map);
    } catch {
      localStorage.removeItem("cart");
    }
  }, []);

  /** ==== Checkout ==== */
  const handleCheckout = () => {
    if (mode === "dinein" && !tableNumber) {
      setTableModalOpen(true);
      return;
    }
    if (!count) return;

    const params = new URLSearchParams();

    if (mode) params.set("mode", mode);
    if (tableNumber) params.set("table", tableNumber);

    router.push(`/view-order?${params.toString()}`);
  };

  /** ==== Loading ==== */
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        ☕ Memuat menu SmartCoffee...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="max-w-4xl mx-auto px-4 md:px-6">
        <HeaderCategory title="SmartCoffee." onCategoryChange={setSelectedCategory} />
      </div>

      {/* Dine-in Info */}
      {mode === "dinein" && tableNumber && (
        <div className="max-w-4xl mx-auto px-4 md:px-6 mt-4">
          <div className="flex items-center justify-between bg-gradient-to-r from-orange-500 to-red-500 text-white py-2 px-4 rounded-lg shadow-md">
            <div className="flex items-center gap-2">
              <span>Anda sedang dine-in di</span>
              <span className="font-bold">{tableNumber}</span>
            </div>
            <button
              onClick={handleExitTable}
              className="bg-white/20 hover:bg-white/30 text-white text-sm px-3 py-1 rounded-lg transition"
            >
              Keluar
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 py-6">
        {/* Best Seller */}
        <section className="mb-10">
          <h2 className="text-xl font-bold text-slate-800 mb-4">BEST SELLER</h2>
          <div className="overflow-x-auto flex gap-4 pb-3">
            {bestsellers.map((b) => {
              const menu = items.find((m) => m.name === b.name);
              if (!menu) return null;

              return (
                <article
                  key={menu.id}
                  className="min-w-[75%] sm:min-w-[45%] lg:min-w-[30%] bg-white p-4 rounded-2xl shadow-md border border-slate-100"
                >
                  <div className="w-full h-36 rounded-xl overflow-hidden mb-3">
                    <img src={menu.img} className="w-full h-full object-cover" />
                  </div>

                  <h3 className="font-semibold">{menu.name}</h3>
                  <p className="text-sm text-slate-500 mt-1 line-clamp-2">{menu.desc}</p>

                  <div className="mt-3 flex items-center justify-between">
                    <div>{formatRp(menu.price)}</div>

                    <div className="flex items-center gap-2">
                      <button onClick={() => removeFromCart(menu.id)} className="px-3 py-1 bg-slate-100 rounded-lg">-</button>
                      <div>{cart[menu.id] || 0}</div>
                      <button onClick={() => addToCart(menu.id)} className="px-3 py-1 bg-blue-600 text-white rounded-lg">+</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Menu per Kategori */}
        {selectedCategory === "SEMUA"
          ? categories.map((cat) => {
              const catItems = items.filter((i) => i.category?.toUpperCase() === cat.toUpperCase());
              if (!catItems.length) return null;

              return (
                <section key={cat} className="mb-10">
                  <h2 className="text-xl font-bold mb-4 mt-10">{cat}</h2>
                  <div className="grid sm:grid-cols-2 gap-6">
                    {catItems.map((it) => (
                      <MenuCard
                        key={it.id}
                        it={it}
                        cart={cart}
                        addToCart={addToCart}
                        removeFromCart={removeFromCart}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          : (
            <section>
              <h2 className="text-xl font-bold mb-4 mt-10">{selectedCategory}</h2>
              <div className="grid sm:grid-cols-2 gap-6">
                {filteredItems.map((it) => (
                  <MenuCard
                    key={it.id}
                    it={it}
                    cart={cart}
                    addToCart={addToCart}
                    removeFromCart={removeFromCart}
                  />
                ))}
              </div>
            </section>
          )}
      </main>

      {count > 0 && (
        <FloatingCartButton
          total={total}
          count={count}
          onOpen={handleCheckout}
        />
      )}

      {/* Modal Pilih Meja */}
      {isTableModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-80 shadow-2xl">
            <h2 className="text-lg font-semibold text-center">🍽 Pilih Nomor Meja</h2>

            <select
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-full border rounded-lg p-2 mt-4"
            >
              <option value="">-- Pilih Meja --</option>

              <optgroup label="Indoor">
                {tables
                  .filter((t) => t.type === "Indoor")
                  .map((t) => (
                    <option key={t.id} value={`Indoor ${t.name}`}>
                      Indoor {t.name}
                    </option>
                  ))}
              </optgroup>

              <optgroup label="Outdoor">
                {tables
                  .filter((t) => t.type === "Outdoor")
                  .map((t) => (
                    <option key={t.id} value={`Outdoor ${t.name}`}>
                      Outdoor {t.name}
                    </option>
                  ))}
              </optgroup>
            </select>

            <div className="flex gap-3 mt-5">
              <button
                className="flex-1 bg-gray-200 py-2 rounded-lg"
                onClick={() => router.push("/")}
              >
                Batal
              </button>

              <button
                className="flex-1 bg-orange-600 text-white py-2 rounded-lg"
                onClick={() => {
                  if (!tableNumber) return;
                  router.push(`/order?mode=dinein&table=${tableNumber}`);
                  setTableModalOpen(false);
                }}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** COMPONENT FOR MENU ITEM */
function MenuCard({ it, cart, addToCart, removeFromCart }: any) {
  return (
    <article className="bg-white p-4 rounded-xl shadow-sm border">
      <div className="flex gap-4">
        <div className="w-28 h-28 rounded-lg overflow-hidden bg-slate-100">
          <img src={it.img} className="w-full h-full object-cover" />
        </div>

        <div className="flex-1">
          <h3 className="font-semibold">{it.name}</h3>
          <p className="text-sm text-slate-500">{it.desc}</p>

          <div className="mt-3 flex items-center justify-between">
            <span>{formatRp(it.price)}</span>

            <div className="flex items-center gap-2">
              <button onClick={() => removeFromCart(it.id)} className="px-3 py-1 bg-slate-100 rounded-lg">-</button>
              <div className="w-8 text-center">{cart[it.id] || 0}</div>
              <button onClick={() => addToCart(it.id)} className="px-3 py-1 bg-blue-600 text-white rounded-lg">+</button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
