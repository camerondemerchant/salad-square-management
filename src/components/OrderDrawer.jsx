import React, { useState } from 'react';
import {
  X,
  Phone,
  MessageSquare,
  Mail,
  Send,
  Car,
  Home,
  Building2,
  Clock,
  CheckCircle2,
  ChefHat,
  Inbox,
  Trash2,
} from 'lucide-react';

const STATUSES = [
  { id: 'Received', label: 'Received', icon: Inbox },
  { id: 'Making Order', label: 'Making Order', icon: ChefHat },
  { id: 'Finished', label: 'Finished', icon: CheckCircle2 },
];

const QUICK_MESSAGES = [
  'We received your order! Starting it fresh right now.',
  'Currently tossing your square bowl 🥗',
  'Your order is ready at the drive-thru window!',
  'Out for delivery to your workplace salad station!',
  'Order complete — enjoy! Fast Food, Finally Fresh.',
];

export default function OrderDrawer({ order, onClose, onUpdateStatus, onSendMessage, onDeleteOrder }) {
  const [text, setText] = useState('');
  const [sentNotice, setSentNotice] = useState('');

  if (!order) return null;

  const handleSend = (msg) => {
    const clean = (msg ?? text).trim();
    if (!clean) return;
    onSendMessage(order.id, clean);
    setText('');
    setSentNotice('Message sent live to customer app!');
    setTimeout(() => setSentNotice(''), 2400);
  };

  const fulfillmentLabel =
    order.fulfillment === 'business'
      ? `Business Station ${order.stationNumber || 'N/A'} (15% Off)`
      : order.fulfillment === 'home'
      ? `Delivery: ${order.address || 'No address'}`
      : `Drive-Thru Pickup · ${order.pickupWindow || 'ASAP'}`;

  const FulfillmentIcon =
    order.fulfillment === 'business' ? Building2 : order.fulfillment === 'home' ? Home : Car;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end">
      <div className="w-full max-w-md bg-[#F7F3E9] h-full flex flex-col shadow-2xl border-l border-[#1B5E3A]/20">
        {/* Header */}
        <div className="bg-[#1B5E3A] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#DCE8D6]">
              Order Details
            </div>
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              #{order.id}
              <span className="text-xs font-bold bg-[#DCE8D6] text-[#14472C] px-2.5 py-0.5 rounded-full">
                {order.status}
              </span>
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Status Stepper */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#E5DFD2] space-y-2.5">
            <div className="text-xs font-extrabold text-[#1E2B22]">Update Order Status</div>
            <div className="grid grid-cols-3 gap-1.5">
              {STATUSES.map((s) => {
                const Icon = s.icon;
                const active = order.status === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => onUpdateStatus(order.id, s.id)}
                    className={`py-2.5 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition ${
                      active
                        ? 'bg-[#1B5E3A] text-white border-[#1B5E3A] shadow-sm'
                        : 'bg-[#F7F3E9] text-[#2F3F34] border-[#DFD8C5] hover:border-[#1B5E3A]/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-center leading-tight">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer & Contact */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#E5DFD2] space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-extrabold text-[#1E2B22]">{order.customerName || 'Customer'}</div>
                <div className="text-[11px] text-[#55665B] flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <span className="text-sm font-extrabold text-[#1B5E3A] tabular-nums">
                ${Number(order.total || 0).toFixed(2)}
              </span>
            </div>

            <div className="bg-[#EBF2E7] rounded-xl px-3 py-2 text-xs font-semibold text-[#1E3B27] flex items-center gap-2">
              <FulfillmentIcon className="w-4 h-4 text-[#1B5E3A] shrink-0" />
              <span>{fulfillmentLabel}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <a
                href={order.phone ? `tel:${order.phone}` : undefined}
                onClick={(e) => {
                  if (!order.phone) e.preventDefault();
                }}
                className={`py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 ${
                  order.phone
                    ? 'bg-[#F7F3E9] text-[#1B5E3A] border-[#1B5E3A]/30 hover:bg-[#DCE8D6]'
                    : 'bg-[#F3F0E7] text-[#94A198] border-[#E5DFD2] cursor-not-allowed'
                }`}
              >
                <Phone className="w-3.5 h-3.5" /> Call
              </a>
              <a
                href={
                  order.phone
                    ? `sms:${order.phone}?body=${encodeURIComponent(`Hi ${order.customerName || 'there'}, your Salad Square order #${order.id} is now: ${order.status}.`)}`
                    : undefined
                }
                onClick={(e) => {
                  if (!order.phone) e.preventDefault();
                }}
                className={`py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 ${
                  order.phone
                    ? 'bg-[#F7F3E9] text-[#1B5E3A] border-[#1B5E3A]/30 hover:bg-[#DCE8D6]'
                    : 'bg-[#F3F0E7] text-[#94A198] border-[#E5DFD2] cursor-not-allowed'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Text
              </a>
              <a
                href={
                  order.email
                    ? `mailto:${order.email}?subject=${encodeURIComponent(`Salad Square Order #${order.id} Update`)}&body=${encodeURIComponent(`Hi ${order.customerName || 'there'}, your order status is: ${order.status}.`)}`
                    : undefined
                }
                onClick={(e) => {
                  if (!order.email) e.preventDefault();
                }}
                className={`py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 ${
                  order.email
                    ? 'bg-[#F7F3E9] text-[#1B5E3A] border-[#1B5E3A]/30 hover:bg-[#DCE8D6]'
                    : 'bg-[#F3F0E7] text-[#94A198] border-[#E5DFD2] cursor-not-allowed'
                }`}
              >
                <Mail className="w-3.5 h-3.5" /> Email
              </a>
            </div>
            {(order.phone || order.email) && (
              <div className="text-[10px] text-[#55665B] space-y-0.5 pt-0.5">
                {order.phone && <div>📞 {order.phone}</div>}
                {order.email && <div>✉️ {order.email}</div>}
              </div>
            )}
          </div>

          {/* Items Breakdown */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#E5DFD2] space-y-2.5">
            <div className="text-xs font-extrabold text-[#1E2B22]">
              Items ({(order.items || []).reduce((s, i) => s + (i.qty || 1), 0)})
            </div>
            <div className="space-y-2 divide-y divide-[#EFEAD9]">
              {(order.items || []).map((item, idx) => (
                <div key={idx} className="pt-2 first:pt-0 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-[#1E2B22]">
                      {item.qty || 1}× {item.name}
                    </div>
                    {item.ingredients && (
                      <div className="text-[10px] text-[#55665B] leading-snug">{item.ingredients}</div>
                    )}
                    {item.cal > 0 && (
                      <div className="text-[10px] text-[#1B5E3A] font-semibold tabular-nums">
                        {item.cal * (item.qty || 1)} kcal · {(item.pro || 0) * (item.qty || 1)}g P
                      </div>
                    )}
                  </div>
                  <span className="font-bold tabular-nums shrink-0">
                    ${((item.price || 0) * (item.qty || 1)).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#EFEAD9] pt-2 text-[11px] space-y-1">
              <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">${Number(order.subtotal || 0).toFixed(2)}</span></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#1B5E3A] font-bold">
                  <span>Business Discount (15%)</span>
                  <span className="tabular-nums">-${Number(order.discount).toFixed(2)}</span>
                </div>
              )}
              {order.deliveryFee > 0 && (
                <div className="flex justify-between"><span>Delivery Fee</span><span className="tabular-nums">${Number(order.deliveryFee).toFixed(2)}</span></div>
              )}
              <div className="flex justify-between text-xs font-extrabold pt-1">
                <span>Total</span>
                <span className="tabular-nums">${Number(order.total || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Live In-App Customer Messaging */}
          <div className="bg-white rounded-2xl p-3.5 border border-[#E5DFD2] space-y-2.5">
            <div className="text-xs font-extrabold text-[#1E2B22]">Message Customer (Live In-App)</div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_MESSAGES.map((qm) => (
                <button
                  key={qm}
                  onClick={() => handleSend(qm)}
                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[#EFEAD9] text-[#1B5E3A] border border-[#1B5E3A]/15 hover:bg-[#DCE8D6] transition text-left"
                >
                  {qm}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a custom update for customer…"
                className="flex-1 bg-[#F7F3E9] border border-[#DFD8C5] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#1B5E3A] text-white text-xs font-bold flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
            {sentNotice && (
              <div className="text-[11px] font-bold text-[#1B5E3A]">{sentNotice}</div>
            )}
            {(order.messages || []).length > 0 && (
              <div className="space-y-1.5 pt-1">
                {order.messages.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-xl px-3 py-1.5 text-[11px] ${
                      m.sender === 'customer'
                        ? 'bg-[#EFEAD9] text-[#1E2B22]'
                        : 'bg-[#DCE8D6] text-[#14472C]'
                    }`}
                  >
                    <div className="font-semibold">
                      <span className="opacity-70">{m.sender === 'customer' ? 'Customer: ' : 'Store: '}</span>
                      {m.text}
                    </div>
                    <div className="text-[9px] opacity-75">
                      {new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-[#EFEAD9] border-t border-[#DFD8C5] flex items-center justify-between shrink-0">
          <button
            onClick={() => {
              onDeleteOrder(order.id);
              onClose();
            }}
            className="text-xs font-bold text-red-600 flex items-center gap-1 hover:underline"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove Order
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#1B5E3A] text-white text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
