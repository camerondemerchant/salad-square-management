// Bulletproof free real-time sync between Salad Square Management & Customer apps
// Combines EventSource (instant SSE), 3s HTTPS poll fallback (mobile-reliable),
// and BroadcastChannel (0ms same-browser sync).

export const DEFAULT_CHANNEL = 'salad-square-live-v2-cdm';

export function getOrdersTopic(channel = DEFAULT_CHANNEL) {
  return `${channel}-orders`;
}

export function getUpdatesTopic(channel = DEFAULT_CHANNEL) {
  return `${channel}-updates`;
}

function getBC(name) {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(name) : null;
  } catch {
    return null;
  }
}

export async function publishOrderUpdate(channel, payload) {
  const topic = getUpdatesTopic(channel);
  const bc = getBC(topic);
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  try {
    const res = await fetch(`https://ntfy.sh/${topic}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function publishDemoOrder(channel, order) {
  const topic = getOrdersTopic(channel);
  const payload = { type: 'NEW_ORDER', order };
  const bc = getBC(topic);
  if (bc) {
    bc.postMessage(payload);
    bc.close();
  }
  try {
    const res = await fetch(`https://ntfy.sh/${topic}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function parseNtfyLines(text, onMessage) {
  if (!text) return;
  const lines = text.split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const wrapper = JSON.parse(line);
      if (wrapper?.event === 'message' && wrapper?.message) {
        onMessage(JSON.parse(wrapper.message));
      }
    } catch {
      // ignore non-JSON frames
    }
  }
}

export function subscribeTopic(topic, onMessage, onStatusChange) {
  let active = true;
  const seen = new Set();

  const dispatch = (data) => {
    if (!active || !data) return;
    const key =
      data.type === 'NEW_ORDER'
        ? `NEW:${data.order?.id}`
        : `${data.type}:${data.orderId}:${data.status || ''}:${data.sentAt || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    onMessage(data);
  };

  // 1. Same-browser instant sync
  const bc = getBC(topic);
  if (bc) bc.onmessage = (e) => dispatch(e.data);

  // 2. HTTPS SSE live stream with since=all
  let es = null;
  if (typeof EventSource !== 'undefined') {
    es = new EventSource(`https://ntfy.sh/${topic}/sse?since=all`);
    es.onopen = () => onStatusChange?.('live');
    es.onerror = () => onStatusChange?.('reconnecting');
    es.onmessage = (evt) => {
      try {
        const wrapper = JSON.parse(evt.data);
        if (wrapper?.event === 'message' && wrapper?.message) {
          dispatch(JSON.parse(wrapper.message));
        }
      } catch {
        // ignore keepalives
      }
    };
  }

  // 3. Reliable 3-second polling fallback
  const poll = async () => {
    try {
      const res = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=all`, { cache: 'no-store' });
      if (res.ok) {
        onStatusChange?.('live');
        parseNtfyLines(await res.text(), dispatch);
      }
    } catch {
      onStatusChange?.('reconnecting');
    }
  };
  poll();
  const timer = setInterval(poll, 3000);

  return () => {
    active = false;
    clearInterval(timer);
    if (es) es.close();
    if (bc) bc.close();
  };
}

export async function pollTopicOnce(topic, onMessage) {
  try {
    const res = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=all`, { cache: 'no-store' });
    if (res.ok) {
      parseNtfyLines(await res.text(), onMessage);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
