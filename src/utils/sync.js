// True real-time two-way WebSocket sync via MQTT over WSS (broker.emqx.io)
// Zero API keys, zero accounts, zero HTTP 429 rate limits, retained messages
// so every active order & message loads immediately whenever the dashboard opens.
import mqtt from 'mqtt';

export const DEFAULT_CHANNEL = 'saladsquare/cdm/v3';
const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';

let client = null;
let currentTopicBase = DEFAULT_CHANNEL;
let msgListeners = new Set();
let statusListeners = new Set();

function getBC(name) {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(name) : null;
  } catch {
    return null;
  }
}

function normalizeChannel(ch) {
  if (!ch || ch.includes('live-sync-2026') || ch.includes('live-v2')) return DEFAULT_CHANNEL;
  return ch;
}

function getClient(channel = DEFAULT_CHANNEL) {
  const clean = normalizeChannel(channel);
  if (client && currentTopicBase === clean) return client;
  if (client) {
    try {
      client.end(true);
    } catch {
      // ignore
    }
    client = null;
  }
  currentTopicBase = clean;

  const clientId = `ss_mgmt_${Math.random().toString(16).slice(2, 10)}`;
  client = mqtt.connect(BROKER_URL, {
    clientId,
    clean: true,
    reconnectPeriod: 2000,
    connectTimeout: 8000,
  });

  client.on('connect', () => {
    statusListeners.forEach((fn) => fn('live'));
    client.subscribe(`${currentTopicBase}/orders/#`, { qos: 1 });
    client.subscribe(`${currentTopicBase}/updates/#`, { qos: 1 });
    client.subscribe(`${currentTopicBase}/messages/#`, { qos: 1 });
  });

  client.on('reconnect', () => statusListeners.forEach((fn) => fn('reconnecting')));
  client.on('offline', () => statusListeners.forEach((fn) => fn('reconnecting')));
  client.on('error', () => statusListeners.forEach((fn) => fn('reconnecting')));

  client.on('message', (topic, message) => {
    try {
      const data = JSON.parse(message.toString());
      msgListeners.forEach((fn) => fn(data));
    } catch {
      // ignore malformed messages
    }
  });

  return client;
}

export function getOrdersTopic(channel = DEFAULT_CHANNEL) {
  return `${normalizeChannel(channel)}/orders`;
}

export function getUpdatesTopic(channel = DEFAULT_CHANNEL) {
  return `${normalizeChannel(channel)}/updates`;
}

export async function publishOrderUpdate(channel, payload) {
  const base = normalizeChannel(channel);
  const bc = getBC('ss-v3-updates');
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  const c = getClient(base);
  if (payload.type === 'STATUS_UPDATE') {
    // Retained latest status per order so customer Pixel always sees the exact latest step
    c.publish(`${base}/updates/${payload.orderId}`, JSON.stringify(payload), { qos: 1, retain: true });
  } else {
    c.publish(
      `${base}/messages/${payload.orderId}/${Date.now()}`,
      JSON.stringify(payload),
      { qos: 1, retain: true }
    );
  }
  return true;
}

export async function publishDemoOrder(channel, order) {
  const base = normalizeChannel(channel);
  const payload = { type: 'NEW_ORDER', order };
  const bc = getBC('ss-v3-orders');
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  const c = getClient(base);
  c.publish(`${base}/orders/${order.id}`, JSON.stringify(payload), { qos: 1, retain: true });
  return true;
}

export function subscribeAll(channel, onMessage, onStatusChange) {
  const base = normalizeChannel(channel);
  const seen = new Set();
  const dispatch = (data) => {
    if (!data) return;
    const key =
      data.type === 'NEW_ORDER'
        ? `NEW:${data.order?.id}`
        : `${data.type}:${data.orderId}:${data.status || ''}:${data.sentAt || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    onMessage(data);
  };

  msgListeners.add(dispatch);
  if (onStatusChange) statusListeners.add(onStatusChange);
  const c = getClient(base);
  if (c.connected && onStatusChange) onStatusChange('live');

  const bcOrders = getBC('ss-v3-orders');
  if (bcOrders) bcOrders.onmessage = (e) => dispatch(e.data);
  const bcUpdates = getBC('ss-v3-updates');
  if (bcUpdates) bcUpdates.onmessage = (e) => dispatch(e.data);

  return () => {
    msgListeners.delete(dispatch);
    if (onStatusChange) statusListeners.delete(onStatusChange);
    if (bcOrders) bcOrders.close();
    if (bcUpdates) bcUpdates.close();
  };
}
