
import mqtt, { MqttClient } from "mqtt";

const DEPLOYED_BROKER = "wss://mqtt.thendralbooking.com:443";

export const MQTT_BROKER_WS_URL =
  process.env.NEXT_PUBLIC_MQTT_BROKER_WS_URL || DEPLOYED_BROKER;

const RECONNECT_PERIOD_MS = 3000;

let client: MqttClient | null = null;

export type MqttMessageMeta = { retain: boolean };
type MessageHandler = (payload: unknown, meta?: MqttMessageMeta) => void;
type GrantHandler = (granted: boolean) => void;

const messageListeners = new Map<string, Set<MessageHandler>>();
const grantListeners = new Map<string, Set<GrantHandler>>();

function brokerLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    return "configured broker";
  }
}

function notifyGranted(topic: string, granted: boolean) {
  grantListeners.get(topic)?.forEach((fn) => fn(granted));
}

function grantQos(entry: unknown): number | null {
  if (typeof entry === "number") return entry;
  if (entry && typeof entry === "object" && "qos" in entry) {
    const qos = (entry as { qos?: unknown }).qos;
    return typeof qos === "number" ? qos : null;
  }
  return null;
}

/**
 * mqtt.js v5 returns [] with no error when the same topic is already in
 * `_resubscribeTopics` (connect handler + React remount). That is not an ACL deny.
 * A real broker denial sets err and/or qos >= 128.
 */
function isSubscriptionGranted(topic: string, err: Error | null | undefined, granted: unknown): boolean {
  if (err) return false;
  if (!Array.isArray(granted)) return true;
  if (granted.length === 0) return true;
  return granted.some((item) => {
    const qos = grantQos(item);
    if (qos !== null && qos >= 128) return false;
    if (item && typeof item === "object" && "topic" in item) {
      const grantedTopic = (item as { topic?: unknown }).topic;
      if (typeof grantedTopic === "string" && grantedTopic !== topic) return false;
    }
    return qos === null || qos < 128;
  });
}

function subscribeTopic(topic: string) {
  if (!client) return;
  client.subscribe(topic, { qos: 1 }, (err, granted) => {
    const accepted = isSubscriptionGranted(topic, err, granted);
    notifyGranted(topic, accepted);
    if (!accepted) {
      console.error("MQTT subscription was not granted for", topic);
    } else if (process.env.NODE_ENV !== "production") {
      console.log("MQTT subscribed to", topic);
    }
  });
}

export function getMqttClient(clientIdSuffix?: string): MqttClient {
  if (client) return client;

  client = mqtt.connect(MQTT_BROKER_WS_URL, {
    clientId: `shop_${clientIdSuffix ?? Math.random().toString(16).slice(2)}`,
    username: process.env.NEXT_PUBLIC_MQTT_USERNAME,
    password: process.env.NEXT_PUBLIC_MQTT_PASSWORD,
    clean: true,
    reconnectPeriod: RECONNECT_PERIOD_MS,
    connectTimeout: 10_000,
    protocolVersion: 4,
  });

  client.on("connect", () => {
    if (process.env.NODE_ENV !== "production") {
      console.log("MQTT connected to", brokerLabel(MQTT_BROKER_WS_URL));
    }
    messageListeners.forEach((_, topic) => {
      subscribeTopic(topic);
    });
  });

  client.on("reconnect", () => {
    if (process.env.NODE_ENV !== "production") {
      console.log("MQTT reconnecting");
    }
    grantListeners.forEach((_, topic) => notifyGranted(topic, false));
  });

  client.on("error", (err) => {
    console.error("MQTT connection error:", err?.message || "connection failed");
  });

  client.on("offline", () => {
    if (process.env.NODE_ENV !== "production") {
      console.warn("MQTT client is offline");
    }
    grantListeners.forEach((_, topic) => notifyGranted(topic, false));
  });

  client.on("message", (topic, message, packet) => {
    const raw = message.toString();

    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      // Publisher may already send an object string. Leave the raw text for the mapper.
    }

    const handlers = messageListeners.get(topic);
    if (handlers) {
      const meta = { retain: Boolean(packet?.retain) };
      handlers.forEach((fn) => fn(payload, meta));
    }
  });

  return client;
}

export function subscribeToTopic(
  topic: string,
  handler: MessageHandler,
  onGranted?: GrantHandler
): () => void {
  if (!messageListeners.has(topic)) {
    messageListeners.set(topic, new Set());
  }
  messageListeners.get(topic)!.add(handler);

  if (onGranted) {
    if (!grantListeners.has(topic)) grantListeners.set(topic, new Set());
    grantListeners.get(topic)!.add(onGranted);
  }

  const c = getMqttClient();
  if (c.connected) {
    subscribeTopic(topic);
  }

  return () => {
    messageListeners.get(topic)?.delete(handler);
    if (onGranted) grantListeners.get(topic)?.delete(onGranted);

    if ((messageListeners.get(topic)?.size ?? 0) === 0) {
      messageListeners.delete(topic);
      grantListeners.delete(topic);
      c.unsubscribe(topic);
    }
  };
}

export function newRequestTopic(shopId: string): string {
  return `service/request/${shopId}`;
}

export function disconnectMqtt(): void {
  if (client) {
    client.end(true);
    client = null;
    messageListeners.clear();
    grantListeners.clear();
  }
}
