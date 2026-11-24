#pragma once
// WiFi menejeri: WiFi saqlanmagan/ulanmasa "Sugorish-Setup" tarmog'i ochiladi (192.168.4.1),
// u yerda faqat WiFi tanlanadi (server manzili dasturda qat'iy). Portal bloklamaydi: sug'orish mantig'i
// WiFi'siz ham ishlayveradi.
#include <WiFiManager.h>
#include "config.h"
#include "display.h"
#include "settings.h"

namespace wifi_setup {
inline WiFiManager wm;
inline uint32_t lastRetry = 0;

inline void showPortal() {
  display::lines("WiFi sozlash", "WiFi: " SETUP_AP_NAME, "Parol:" SETUP_AP_PASS, "Sahifa:192.168.4.1");
}

inline void begin() {
  wm.setTitle("Sug'orish tizimi");
  wm.setConfigPortalBlocking(false);
  wm.setConfigPortalTimeout(0);
  wm.setConnectTimeout(20);
  wm.setAPCallback([](WiFiManager*) {
    // Portal ochiq paytda STA o'zi qayta-qayta ulanishga urinsa, radio kanallarni almashtirib AP'ni
    // telefon ko'rmaydigan/ulanolmaydigan qilib qo'yadi. Shuning uchun avto-qayta ulanishni o'chiramiz.
    WiFi.setAutoReconnect(false);
    WiFi.disconnect(false, false);
    lastRetry = millis();
    showPortal();
  });

  display::lines("WiFi ulanmoqda", "Saqlangan tarmoq", "bo'yicha...");
  wm.autoConnect(SETUP_AP_NAME, SETUP_AP_PASS);  // ulanmasa portalni ochadi va qaytadi
}

// Har loop'da chaqiriladi
inline void loop() {
  wm.process();

  if (wm.getConfigPortalActive()) {
    if (WiFi.status() == WL_CONNECTED) {
      wm.stopConfigPortal();
    } else if (wm.getWiFiIsSaved() && WiFi.softAPgetStationNum() == 0 && millis() - lastRetry > 300000) {
      // Router vaqtincha o'chgan bo'lishi mumkin: kamdan-kam (5 daqiqada) va hech kim portalga ulanmagan bo'lsa sinaymiz
      lastRetry = millis();
      WiFi.begin();
    }
  }
}

inline bool portalActive() { return wm.getConfigPortalActive(); }

// BOOT tugmasi 5 s bosilsa: WiFi va server sozlamalarini o'chirib, qayta ishga tushadi
inline void checkResetButton() {
  static uint32_t downSince = 0;
  if (digitalRead(PIN_RESET_BTN) == LOW) {
    if (!downSince) downSince = millis();
    if (millis() - downSince > RESET_HOLD_MS) {
      display::lines("Sozlamalar", "o'chirilmoqda...");
      wm.resetSettings();
      settings::clearAll();
      delay(500);
      ESP.restart();
    }
  } else {
    downSince = 0;
  }
}
}  // namespace wifi_setup
