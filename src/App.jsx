import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Inbox,
  ChefHat,
  CheckCircle2,
  Car,
  Home,
  Building2,
  ArrowRight,
  PlusCircle,
  Wifi,
  Settings,
  X,
  MessageSquare,
} from 'lucide-react';
import {
  DEFAULT_CHANNEL,
  getOrdersTopic,
  getUpdatesTopic,
  publishOrderUpdate,
  publishDemoOrder,
  subscribeTopic,
} from './utils/sync';
import OrderDrawer from './components/OrderDrawer';

const STORAGE_KEY = 'ss_management_state_v1';

const COLUMNS = [
  { id: 'Received', title: 'Received', icon: Inbox, next: 'Making Order', nextLabel: 'Start Making', accent: 'bg-[#DCE8D6] text-[#14472C]' },
  { id: 'Making Order', title: 'Making Order', icon: ChefHat, next: 'Finished', nextLabel: 'Mark Finished', accent: 'bg-amber-100 text-amber-900' },
  { id: 'Finished', title: 'Finished', icon: CheckCircle2, next: null, nextLabel: null, accent: 'bg-[#1B5E3A] text-white' },
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { channel: DEFAULT_CHANNEL, orders: [] };
    return { channel: DEFAULT_CHANNEL, orders: [], ...JSON.parse(raw) };
  } catch {
    return { channel: DEFAULT_CHANNEL, orders: [] };
  }
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [syncStatus, setSyncStatus] = useState('connecting');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  // Live real-time listener for incoming customer orders
  useEffect(() => {
    const unsubOrders = subscribeTopic(
      getOrdersTopic(state.channel),
      (payload) => {
        if (payload?.type === 'NEW_ORDER' && payload?.order?.id) {
          setState((prev) => {
            if (prev.orders.some((o) => o.id === payload.order.id)) return prev;
            const incoming = {
              status: 'Received',
              messages: [],
              ...payload.order,
            };
            return { ...prev, orders: [incoming, ...prev.orders] };
          });
        }
        if (payload?.type === 'CUSTOMER_MESSAGE' && payload?.orderId && payload?.message) {
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => {
              if (o.id !== payload.orderId) return o;
              const exists = (o.messages || []).some((m) => m.sentAt === payload.sentAt);
              if (exists) return o;
              return {
                ...o,
                messages: [
                  ...(o.messages || []),
                  { sender: 'customer', text: payload.message, sentAt: payload.sentAt },
                ],
              };
            }),
          }));
        }
      },
      setSyncStatus
    );

    const unsubUpdates = subscribeTopic(getUpdatesTopic(state.channel), (payload) => {
      if (!payload?.orderId) return;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== payload.orderId) return o;
          if (payload.type === 'STATUS_UPDATE') {
            return { ...o, status: payload.status };
          }
          if (payload.type === 'STORE_MESSAGE' && payload.message) {
            const exists = (o.messages || []).some((m) => m.sentAt === payload.sentAt);
            if (exists) return o;
            return {
              ...o,
              messages: [...(o.messages || []), { text: payload.message, sentAt: payload.sentAt }],
            };
          }
          return o;
        }),
      }));
    });

    return () => {
      unsubOrders();
      unsubUpdates();
    };
  }, [state.channel]);

  const updateStatus = (orderId, newStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)),
    }));
    publishOrderUpdate(state.channel, {
      type: 'STATUS_UPDATE',
      orderId,
      status: newStatus,
      sentAt: new Date().toISOString(),
    });
  };

  const sendMessage = (orderId, text) => {
    const sentAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, messages: [...(o.messages || []), { text, sentAt }] } : o
      ),
    }));
    publishOrderUpdate(state.channel, {
      type: 'STORE_MESSAGE',
      orderId,
      message: text,
      sentAt,
    });
  };

  const deleteOrder = (orderId) => {
    setState((prev) => ({ ...prev, orders: prev.orders.filter((o) => o.id !== orderId) }));
  };

  const createTestOrder = () => {
    const id = `SS${Math.floor(1000 + Math.random() * 9000)}`;
    const isBiz = Math.random() > 0.5;
    const subtotal = isBiz ? 31.78 : 15.49;
    const discount = isBiz ? subtotal * 0.15 : 0;
    const order = {
      id,
      customerName: isBiz ? 'Alex M.' : 'Liliana',
      phone: '555-0192',
      email: 'liliana@example.com',
      fulfillment: isBiz ? 'business' : 'drive-thru',
      stationNumber: isBiz ? 'SQ-402' : '',
      pickupWindow: 'ASAP (8–12 min)',
      items: isBiz
        ? [
            { name: 'Power Pesto Grain', qty: 1, price: 16.29, cal: 790, pro: 52, ingredients: 'Spinach, chicken, chickpeas, parmesan' },
            { name: 'Keto Berry Zest', qty: 1, price: 15.49, cal: 640, pro: 45, ingredients: 'Spinach, berries, avocado, goat cheese' },
          ]
        : [{ name: 'Keto Berry Zest', qty: 1, price: 15.49, cal: 640, pro: 45, ingredients: 'Spinach, chicken, strawberries, avocado' }],
      subtotal,
      discount,
      deliveryFee: 0,
      total: subtotal - discount,
      createdAt: new Date().toISOString(),
      status: 'Received',
      messages: [],
    };
    setState((prev) => ({ ...prev, orders: [order, ...prev.orders] }));
    publishDemoOrder(state.channel, order);
  };

  const filtered = useMemo(() => {
    return state.orders.filter((o) => {
      if (filter !== 'all' && o.fulfillment !== filter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${o.id} ${o.customerName || ''} ${o.stationNumber || ''} ${(o.items || []).map((i) => i.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.orders, filter, search]);

  const stats = useMemo(() => {
    return {
      received: state.orders.filter((o) => o.status === 'Received').length,
      making: state.orders.filter((o) => o.status === 'Making Order').length,
      finished: state.orders.filter((o) => o.status === 'Finished').length,
      revenue: state.orders.reduce((s, o) => s + Number(o.total || 0), 0),
      business: state.orders.filter((o) => o.fulfillment === 'business').length,
    };
  }, [state.orders]);

  const selectedOrder = state.orders.find((o) => o.id === selectedId) || null;

  return (
    <div className="min-h-screen bg-[#EFEAD9] text-[#1E2B22] flex flex-col">
      {/* Top Store Command Bar */}
      <header className="bg-[#1B5E3A] text-white px-4 sm:px-6 py-3 shadow-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="./logo.png" alt="Salad Square Management" className="w-11 h-11 rounded-2xl object-cover shadow-md" />
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight">Salad Square</h1>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#DCE8D6] text-[#14472C] px-2 py-0.5 rounded-full">
                  Management
                </span>
              </div>
              <div className="text-[11px] text-[#DCE8D6] flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${syncStatus === 'live' ? 'bg-lime-300 animate-pulse' : 'bg-amber-300'}`} />
                <Wifi className="w-3 h-3" />
                <span>{syncStatus === 'live' ? 'Live Sync Active' : 'Connecting to Live Feed…'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={createTestOrder}
              className="px-3.5 py-2 rounded-xl bg-white text-[#1B5E3A] text-xs font-extrabold flex items-center gap-1.5 hover:bg-[#DCE8D6] transition shadow-sm"
            >
              <PlusCircle className="w-4 h-4" /> Test Order
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
              aria-label="Sync settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Received', val: stats.received, highlight: true },
            { label: 'Making Order', val: stats.making },
            { label: 'Finished', val: stats.finished },
            { label: 'Revenue', val: `$${stats.revenue.toFixed(2)}` },
            { label: 'Business (-15%)', val: stats.business },
          ].map((k) => (
            <div
              key={k.label}
              className={`rounded-2xl p-3 border ${
                k.highlight
                  ? 'bg-[#DCE8D6] border-[#1B5E3A]/25 text-[#14472C]'
                  : 'bg-white border-[#E5DFD2]'
              }`}
            >
              <div className="text-[11px] font-bold opacity-80">{k.label}</div>
              <div className="text-xl font-extrabold tabular-nums">{k.val}</div>
            </div>
          ))}
        </section>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#55665B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, customer, station #, or salad…"
              className="w-full bg-white border border-[#E5DFD2] rounded-xl pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All Orders' },
              { id: 'drive-thru', label: 'Drive-Thru' },
              { id: 'home', label: 'Delivery' },
              { id: 'business', label: 'Business -15%' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition ${
                  filter === f.id
                    ? 'bg-[#1B5E3A] text-white'
                    : 'bg-white text-[#2F3F34] border border-[#E5DFD2] hover:bg-[#DCE8D6]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Live Order Board */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((col) => {
            const Icon = col.icon;
            const colOrders = filtered.filter((o) => o.status === col.id);
            return (
              <section key={col.id} className="bg-[#F7F3E9] rounded-3xl p-3 border border-[#DFD8C5] space-y-3 min-h-[260px]">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${col.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h2 className="text-sm font-extrabold text-[#1E2B22]">{col.title}</h2>
                  </div>
                  <span className="text-xs font-extrabold bg-white border border-[#E5DFD2] px-2.5 py-0.5 rounded-full tabular-nums">
                    {colOrders.length}
                  </span>
                </div>

                {colOrders.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#DFD8C5] p-6 text-center text-xs text-[#6B7C70]">
                    No orders in {col.title.toLowerCase()}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colOrders.map((ord) => {
                      const ModeIcon =
                        ord.fulfillment === 'business' ? Building2 : ord.fulfillment === 'home' ? Home : Car;
                      return (
                        <div
                          key={ord.id}
                          onClick={() => setSelectedId(ord.id)}
                          className="bg-white rounded-2xl p-3.5 border border-[#E5DFD2] shadow-[0_3px_12px_rgba(27,94,58,0.05)] hover:border-[#1B5E3A] cursor-pointer transition space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-extrabold text-[#1E2B22]">
                                #{ord.id} · {ord.customerName || 'Guest'}
                              </div>
                              <div className="text-[10px] font-bold text-[#1B5E3A] flex items-center gap-1 mt-0.5">
                                <ModeIcon className="w-3 h-3" />
                                {ord.fulfillment === 'business'
                                  ? `Station ${ord.stationNumber} (-15%)`
                                  : ord.fulfillment === 'home'
                                  ? 'Home Delivery'
                                  : 'Drive-Thru Pickup'}
                              </div>
                            </div>
                            <span className="text-xs font-extrabold tabular-nums text-[#1B5E3A]">
                              ${Number(ord.total || 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="text-[11px] text-[#4C5E52] line-clamp-2">
                            {(ord.items || []).map((i) => `${i.qty || 1}× ${i.name}`).join(', ')}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] text-[#6B7C70] flex items-center gap-1">
                              {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              {(ord.messages || []).length > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[#1B5E3A] font-bold ml-1">
                                  <MessageSquare className="w-3 h-3" /> {ord.messages.length}
                                </span>
                              )}
                            </span>
                            {col.next && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateStatus(ord.id, col.next);
                                }}
                                className="px-2.5 py-1 rounded-full bg-[#1B5E3A] text-white text-[10px] font-bold flex items-center gap-1 hover:bg-[#14472C] transition"
                              >
                                {col.nextLabel} <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>

      {/* Order Details & Contact Drawer */}
      <OrderDrawer
        order={selectedOrder}
        onClose={() => setSelectedId(null)}
        onUpdateStatus={updateStatus}
        onSendMessage={sendMessage}
        onDeleteOrder={deleteOrder}
      />

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#F7F3E9] rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#1B5E3A]">Live Sync Settings</h2>
              <button onClick={() => setShowSettings(false)} className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">Shared Sync Channel ID</label>
              <input
                type="text"
                value={state.channel}
                onChange={(e) => setState((prev) => ({ ...prev, channel: e.target.value.trim() || DEFAULT_CHANNEL }))}
                className="w-full bg-white border border-[#DFD8C5] rounded-xl px-3 py-2 text-xs font-mono"
              />
              <p className="text-[10px] text-[#55665B]">
                Matches the customer app automatically so every order placed on your Pixel appears here live.
              </p>
            </div>
            <button
              onClick={() => {
                setState((prev) => ({ ...prev, orders: [] }));
                setShowSettings(false);
              }}
              className="w-full py-2.5 rounded-xl bg-white border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50"
            >
              Clear All Demo Orders
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
