#pragma once
// Barqarorlik: WiFi'ni qayta ulash, hardware watchdog, "osilib qolgan" holatdan qutqarish.
#include <WiFi.h>
#include <esp_task_wdt.h>
#include "config.h"
#include "controller.h"
#include "net.h"

namespace health {
inline uint32_t wifiLostSince = 0;
inline uint32_t lastReconnect = 0;
inline bool everConnected = false;

inline void begin(bool portalActive) {
  WiFi.persistent(true);
  // Sozlash tarmog'i ochiq paytda avto-qayta ulanish o'chiq turadi (aks holda radio kanal almashtirib AP'ni buzadi)
  WiFi.setAutoReconnect(!portalActive);
  WiFi.setSleep(false);  // modem uyqusi o'chiq: past kechikish va barqaror WebSocket
  WiFi.onEvent([](WiFiEvent_t ev, WiFiEventInfo_t info) {
    if (ev == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) Serial.printf("[wifi] uzildi (sabab %d)\n", info.wifi_sta_disconnected.reason);
    if (ev == ARDUINO_EVENT_WIFI_STA_GOT_IP) Serial.printf("[wifi] IP %s\n", WiFi.localIP().toString().c_str());
  });

  // Loop 20 s dan ortiq qotib qolsa (osilish) chip o'zi qayta ishga tushadi; relelar boshlanishda o'chiq
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  esp_task_wdt_config_t cfg = {.timeout_ms = 20000, .idle_core_mask = 0, .trigger_panic = true};
  esp_task_wdt_reconfigure(&cfg);
#else
  esp_task_wdt_init(20, true);
#endif
  esp_task_wdt_add(NULL);
}

inline void loop(const sg::Controller& c, bool portalActive) {
  esp_task_wdt_reset();
  uint32_t now = millis();

  if (WiFi.status() == WL_CONNECTED) {
    if (!everConnected) WiFi.setAutoReconnect(true);
    everConnected = true;
    wifiLostSince = 0;
  } else if (!wifiLostSince) {
    wifiLostSince = now;
  }

  // Saqlangan tarmoq bor, lekin avtomatik qayta ulanish ishlamayapti: har 30 s da qo'lda urinamiz
  if (everConnected && WiFi.status() != WL_CONNECTED && !portalActive && now - lastReconnect > 30000) {
    lastReconnect = now;
    Serial.println("[wifi] qayta ulanish...");
    WiFi.disconnect();
    WiFi.reconnect();
  }

  // WiFi bor, lekin server 10 daqiqadan beri yo'q (DNS/stack muammosi): sog'lom holatga qaytish uchun
  // qayta ishga tushamiz. Faqat nasoslar o'chiq paytda (ishlab turgan sug'orishni uzmaslik uchun).
  bool anyPump = c.fill.on || c.running_zones() > 0;
  if (net::started && WiFi.status() == WL_CONNECTED && !net::connected && !anyPump &&
      now - net::lastConnectedMs > 600000UL && now > 600000UL) {
    Serial.println("[health] server 10 daqiqa javob bermadi, qayta ishga tushish");
    delay(200);
    ESP.restart();
  }
}
}  // namespace health
