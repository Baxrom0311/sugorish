#pragma once
// Serverga WebSocket: telemetriya yuborish, buyruq va configni qabul qilish. Protokol: backend/app/services/hub.py
#include <ArduinoJson.h>
#include <WebSocketsClient.h>
#include <WiFi.h>
#include "config.h"
#include "controller.h"
#include "hardware.h"
#include "settings.h"

namespace net {
inline WebSocketsClient ws;
inline bool connected = false;
inline bool started = false;
inline bool dirty = true;  // holat o'zgardi: telemetriyani kutmasdan darhol yuboramiz

inline void send(JsonDocument& d) {
  if (!connected) return;
  String out;
  serializeJson(d, out);
  ws.sendTXT(out);
}

inline void sendEvent(const char* msg) {
  Serial.printf("[event] %s\n", msg);
  JsonDocument d;
  d["type"] = "event";
  d["msg"] = msg;
  send(d);
}

inline void sendAck(const char* id, bool ok, const char* err = "") {
  JsonDocument d;
  d["type"] = "ack";
  d["id"] = id;
  d["ok"] = ok;
  d["error"] = err;
  send(d);
}

// JSON -> sg::Config (yo'q maydonlar joriy qiymatida qoladi)
inline void parseConfig(JsonVariantConst j, sg::Config& c) {
  if (j["mode"].is<const char*>()) c.mode = strcmp(j["mode"], "manual") == 0 ? sg::Mode::Manual : sg::Mode::Auto;
  c.level_sensors = j["level_sensors"] | c.level_sensors;
  c.fill_max_run_s = j["fill_max_run_s"] | c.fill_max_run_s;
  c.cooldown_s = j["cooldown_s"] | c.cooldown_s;
  c.max_parallel = j["max_parallel"] | c.max_parallel;
  JsonArrayConst zs = j["zones"];
  for (int i = 0; i < sg::ZONES && i < (int)zs.size(); i++) {
    JsonObjectConst z = zs[i];
    auto& zc = c.zones[i];
    zc.enabled = z["enabled"] | zc.enabled;
    zc.low = z["low"] | zc.low;
    zc.high = z["high"] | zc.high;
    zc.max_run_s = z["max_run_s"] | zc.max_run_s;
    zc.dry_raw = z["dry_raw"] | zc.dry_raw;
    zc.wet_raw = z["wet_raw"] | zc.wet_raw;
  }
  if (c.max_parallel < 1) c.max_parallel = 1;
}

inline void loadSavedConfig(sg::Controller& ctl) {
  if (settings::configJson.isEmpty()) return;
  JsonDocument d;
  if (!deserializeJson(d, settings::configJson)) parseConfig(d, ctl.cfg);
}

inline int targetIndex(const char* t) {
  if (!strcmp(t, "fill")) return 0;
  if (!strncmp(t, "zone", 4) && t[4] >= '1' && t[4] <= '0' + sg::ZONES && !t[5]) return t[4] - '0';
  return -1;
}

inline sg::Controller* ctl = nullptr;
inline sg::Inputs (*readInputs)() = nullptr;

inline void onText(uint8_t* payload, size_t length) {
  JsonDocument d;
  if (deserializeJson(d, payload, length)) return;
  const char* type = d["type"] | "";

  if (!strcmp(type, "config")) {
    sg::Mode before = ctl->cfg.mode;
    parseConfig(d, ctl->cfg);
    if (before != ctl->cfg.mode) ctl->set_mode(ctl->cfg.mode, millis());
    String json;
    serializeJson(d, json);
    if (json != settings::configJson) settings::saveConfig(json);  // flashni keraksiz yemaslik
    dirty = true;
  } else if (!strcmp(type, "cmd")) {
    const char* id = d["id"] | "";
    int idx = targetIndex(d["target"] | "");
    if (idx < 0) return sendAck(id, false, "noma'lum nasos");
    bool ok = ctl->command(idx, d["on"] | false, readInputs()) == sg::Cmd::Ok;
    sendAck(id, ok, ok ? "" : "rad etildi");
    dirty = true;
  }
}

inline void onEvent(WStype_t type, uint8_t* payload, size_t length) {
  switch (type) {
    case WStype_CONNECTED: {
      connected = true;
      Serial.println("[ws] ulandi");
      JsonDocument d;
      d["type"] = "hello";
      d["fw"] = FW_VERSION;
      d["ip"] = WiFi.localIP().toString();
      send(d);
      dirty = true;
      break;
    }
    case WStype_DISCONNECTED:
      Serial.printf("[ws] uzildi (heap %u, eng kam %u)\n", ESP.getFreeHeap(), ESP.getMinFreeHeap());
      connected = false;
      break;
    case WStype_TEXT:
      onText(payload, length);
      break;
    case WStype_ERROR:
      Serial.printf("[ws] XATO: %.*s\n", (int)length, payload ? (const char*)payload : "");
      break;
    default:
      Serial.printf("[ws] hodisa turi %d\n", (int)type);
      break;
  }
}

// WiFi ulangandan keyin bir marta chaqiriladi (server manzili sozlangan bo'lsa)
inline void startIfReady() {
  if (started || WiFi.status() != WL_CONNECTED || settings::host.isEmpty()) return;
  started = true;
  String path = String("/ws/device/") + DEVICE_ID + "?token=" + settings::token;
  if (settings::useTls()) ws.beginSSL(settings::host, settings::port, path);  // wss:// (sertifikat tekshirilmaydi, token bilan himoyalangan)
  else ws.begin(settings::host, settings::port, path);
  ws.onEvent(onEvent);
  ws.setReconnectInterval(WS_RECONNECT_MS);
  ws.enableHeartbeat(WS_HEARTBEAT_MS, 3000, 2);
  Serial.printf("[ws] %s://%s:%u\n", settings::useTls() ? "wss" : "ws", settings::host.c_str(), settings::port);
}

inline uint32_t lastConnectedMs = 0;  // oxirgi marta WS ulangan vaqt (health check uchun)

inline void loop() {
  startIfReady();
  if (started) ws.loop();
  if (connected) lastConnectedMs = millis();
}

inline void sendTelemetry(const sg::Controller& c) {
  if (!connected) return;
  JsonDocument d;
  d["type"] = "telemetry";
  d["mode"] = c.cfg.mode == sg::Mode::Auto ? "auto" : "manual";
  JsonArray zs = d["zones"].to<JsonArray>();
  for (int i = 0; i < sg::ZONES; i++) {
    JsonObject z = zs.add<JsonObject>();
    if (hw::moisture[i] >= 0) z["moisture"] = roundf(hw::moisture[i] * 10) / 10;
    else z["moisture"] = nullptr;
    z["raw"] = hw::raw[i];
    z["pump"] = c.zone[i].on;
  }
  d["fill_on"] = c.fill.on;
  if (c.cfg.level_sensors) {
    d["level_low"] = hw::levelLow();
    d["level_high"] = hw::levelHigh();
  } else {
    d["level_low"] = nullptr;
    d["level_high"] = nullptr;
  }
  d["rssi"] = WiFi.RSSI();
  send(d);
  dirty = false;
}
}  // namespace net
