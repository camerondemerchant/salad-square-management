// Real-time two-way WebSocket sync via HiveMQ MQTT over WSS
// Verified retain: true support, zero accounts, zero API keys, zero rate limits.
import mqtt from 'mqtt';

export const DEFAULT_CHANNEL = 'saladsquare/cdm/v4';
const BROKER_URL = 'wss://broker.hivemq.com:8884/mqtt';

let client = null;
let currentTopicBase = DEFAULT_CHANNEL;
let msgListeners = new Set();
let statusListeners = new Set();
let pendingQueue = [];

function getBC(name) {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(name) : null;
  } catch {
    return null;
  }
}

function normalizeChannel(ch) {
  if (!ch || ch.includes('live-sync-2026') || ch.includes('live-v2') || ch.includes('/v3')) {
    return DEFAULT_CHANNEL;
  }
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

    // Ask any open Customer Apps to re-broadcast active orders right away
    client.publish(`${currentTopicBase}/sync`, JSON.stringify({ type: 'SYNC_REQUEST', ts: Date.now() }), {
      qos: 1,
      retain: false,
    });

    while (pendingQueue.length > 0) {
      const { topic, body, retain } = pendingQueue.shift();
      client.publish(topic, body, { qos: 1, retain });
    }
  });

  client.on('reconnect', () => statusListeners.forEach((fn) => fn('reconnecting')));
  client.on('offline', () => statusListeners.forEach((fn) => fn('reconnecting')));
  client.on('error', () => statusListeners.forEach((fn) => fn('reconnecting')));

  client.on('message', (topic, message) => {
    const raw = message.toString();
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      msgListeners.forEach((fn) => fn(data));
    } catch {
      // ignore malformed messages
    }
  });

  return client;
}

function publishSafe(channel, topic, payload, retain = true) {
  const body = JSON.stringify(payload);
  const c = getClient(channel);
  if (c.connected) {
    c.publish(topic, body, { qos: 1, retain });
  } else {
    pendingQueue.push({ topic, body, retain });
  }
}

export function requestSync(channel = DEFAULT_CHANNEL) {
  const base = normalizeChannel(channel);
  publishSafe(base, `${base}/sync`, { type: 'SYNC_REQUEST', ts: Date.now() }, false);
}

export function publishOrderUpdate(channel, payload) {
  const base = normalizeChannel(channel);
  const bc = getBC('ss-v4-updates');
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  if (payload.type === 'STATUS_UPDATE') {
    publishSafe(base, `${base}/updates/${payload.orderId}`, payload, true);
  } else {
    publishSafe(base, `${base}/messages/${payload.orderId}/${Date.now()}`, payload, true);
  }
  return true;
}

export function publishDemoOrder(channel, order) {
  const base = normalizeChannel(channel);
  const payload = { type: 'NEW_ORDER', order };
  const bc = getBC('ss-v4-orders');
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  publishSafe(base, `${base}/orders/${order.id}`, payload, true);
  return true;
}

export function clearOrderRetained(channel, orderId) {
  const base = normalizeChannel(channel);
  const c = getClient(base);
  if (c.connected) {
    c.publish(`${base}/orders/${orderId}`, '', { qos: 1, retain: true });
  }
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

  const bcOrders = getBC('ss-v4-orders');
  if (bcOrders) bcOrders.onmessage = (e) => dispatch(e.data);
  const bcUpdates = getBC('ss-v4-updates');
  if (bcUpdates) bcUpdates.onmessage = (e) => dispatch(e.data);

  return () => {
    msgListeners.delete(dispatch);
    if (onStatusChange) statusListeners.delete(onStatusChange);
    if (bcOrders) bcOrders.close();
    if (bcUpdates) bcUpdates.close();
  };
}
