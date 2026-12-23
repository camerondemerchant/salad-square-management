// Free zero-setup cross-device real-time sync using ntfy.sh HTTPS + SSE

export const DEFAULT_CHANNEL = 'salad-square-live-sync-2026-cdm';

export function getOrdersTopic(channel = DEFAULT_CHANNEL) {
  return `${channel}-orders`;
}

export function getUpdatesTopic(channel = DEFAULT_CHANNEL) {
  return `${channel}-updates`;
}

export async function publishOrderUpdate(channel, payload) {
  try {
    await fetch(`https://ntfy.sh/${getUpdatesTopic(channel)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

export async function publishDemoOrder(channel, order) {
  try {
    await fetch(`https://ntfy.sh/${getOrdersTopic(channel)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ type: 'NEW_ORDER', order }),
    });
    return true;
  } catch {
    return false;
  }
}

export function subscribeTopic(topic, onMessage, onStatusChange) {
  if (typeof EventSource === 'undefined') return () => {};
  const url = `https://ntfy.sh/${topic}/sse?since=12h`;
  const es = new EventSource(url);

  es.onopen = () => onStatusChange?.('live');
  es.onerror = () => onStatusChange?.('reconnecting');
  es.onmessage = (evt) => {
    try {
      const wrapper = JSON.parse(evt.data);
      if (wrapper?.event === 'message' && wrapper?.message) {
        const data = JSON.parse(wrapper.message);
        onMessage(data);
      }
    } catch {
      // ignore non-JSON keepalives
    }
  };

  return () => es.close();
}
