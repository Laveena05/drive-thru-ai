"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CartItem, formatPrice } from "@/lib/menu";

interface OrderPayload {
  orderNumber: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  total: number;
  timestamp: number;
}

export default function PaymentPage() {
  const [order, setOrder] = useState<OrderPayload | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem("drivethru_order");
      if (raw) {
        const parsed = JSON.parse(raw) as OrderPayload;
        if (parsed && parsed.orderNumber && Array.isArray(parsed.items)) {
          setOrder(parsed);
        }
      }
    } catch {
      // ignore corrupt payloads
    }
    setLoaded(true);
  }, []);

  const handleNewOrder = () => {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem("drivethru_order");
      } catch {
        // ignore
      }
    }
  };

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950">
        <div className="text-zinc-500">Loading…</div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-8 w-8"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-zinc-100">
            No Order Found
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            We couldn't find an active order. Head back to start a new one.
          </p>
          <Link
            href="/order"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 px-6 py-3 font-semibold text-white shadow-lg shadow-orange-500/20 ring-1 ring-orange-400/30 transition-all duration-200 hover:from-orange-400 hover:to-orange-500"
          >
            Start a New Order
          </Link>
        </div>
      </main>
    );
  }

  const dt = new Date(order.timestamp);
  const timestamp = dt.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[28rem] w-[28rem] rounded-full bg-emerald-500/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-32 h-[24rem] w-[24rem] rounded-full bg-orange-500/15 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-2xl px-4 sm:px-6">
        <div className="text-center">
          <div className="mx-auto inline-flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-2xl shadow-emerald-500/40 ring-4 ring-emerald-500/20">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-10 w-10"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">
            <span className="bg-gradient-to-br from-emerald-300 via-emerald-400 to-emerald-500 bg-clip-text text-transparent">
              Order Confirmed
            </span>
          </h1>
          <p className="mt-2 text-zinc-400">
            We've placed your order. Pull forward to the next window.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl sm:p-8">
          <div className="text-center">
            <div className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              Order Number
            </div>
            <div className="mt-2 text-6xl font-bold tracking-tight sm:text-7xl">
              <span className="bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 bg-clip-text text-transparent animate-glow">
                #{order.orderNumber}
              </span>
            </div>
            <div className="mt-3 text-xs text-zinc-500">{timestamp}</div>
          </div>

          <div className="mt-6 rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-center text-sm text-orange-200">
            Please drive ahead to the payment window.
          </div>

          <div className="mt-6 border-t border-zinc-800 pt-6">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-200">
              Items
            </h2>
            <ul className="mt-3 space-y-2">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/70 px-3 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 px-2 text-xs font-bold text-white">
                      ×{item.quantity}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-zinc-100">
                        {item.name}
                      </div>
                      {item.size && (
                        <div className="text-xs text-zinc-500 capitalize">
                          {item.size}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-zinc-200">
                    {formatPrice(item.unitPrice * item.quantity)}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-1.5 border-t border-zinc-800 pt-5 text-sm">
            <div className="flex items-center justify-between text-zinc-400">
              <span>Subtotal</span>
              <span className="font-medium text-zinc-200">
                {formatPrice(order.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span>Tax</span>
              <span className="font-medium text-zinc-200">
                {formatPrice(order.tax)}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between border-t border-zinc-800 pt-3">
              <div className="text-sm font-medium text-zinc-300">Total</div>
              <div className="text-2xl font-bold tracking-tight text-orange-400">
                {formatPrice(order.total)}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/order"
            onClick={handleNewOrder}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 px-5 py-3.5 font-semibold text-white shadow-xl shadow-orange-500/20 ring-1 ring-orange-400/30 transition-all duration-200 hover:from-orange-400 hover:to-orange-500"
          >
            New Order
          </Link>
          <Link
            href="/"
            onClick={handleNewOrder}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 px-5 py-3.5 font-semibold text-zinc-100 shadow-lg transition-all duration-200 hover:bg-zinc-700"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
