'use client';

import { useState } from 'react';

type Item = { id: string; name: string; slug: string; price_mmk: number; quantity: number };
const KEY = 'jbe-digital-cart';

export default function AddToCart({ product }: { product: Omit<Item, 'quantity'> }) {
  const [added, setAdded] = useState(false);
  function add() {
    try {
      const current: Item[] = JSON.parse(localStorage.getItem(KEY) || '[]');
      const existing = current.find((item) => item.id === product.id);
      const next = existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1 }];
      localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('jbe-cart-updated'));
      setAdded(true);
    } catch {
      setAdded(false);
    }
  }
  return <button onClick={add} className="rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-3 font-bold text-slate-950">{added ? 'Added to cart ✓' : 'Add to cart'}</button>;
}
