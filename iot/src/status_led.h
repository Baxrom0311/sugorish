#pragma once
// Plata LED'i (GPIO2) holatni ko'rsatadi:
//   tez miltillaydi (0,2 s)  - WiFi sozlash tarmog'i ochiq, sozlash kerak
//   sekin miltillaydi (1 s)  - WiFi'ga ulanmagan, qayta urinmoqda
//   ikki marta chaqnaydi     - WiFi bor, server bilan aloqa yo'q
//   doim yonib turadi        - WiFi va server ulangan
#include <Arduino.h>
#include "config.h"

namespace status_led {
inline void begin() { pinMode(PIN_STATUS_LED, OUTPUT); digitalWrite(PIN_STATUS_LED, LOW); }

inline void loop(bool portal, bool wifi, bool server) {
  uint32_t t = millis();
  bool on;
  if (wifi && server) on = true;
  else if (wifi) {
    uint32_t p = t % 1500;  // ikki qisqa chaqnash, keyin pauza
    on = p < 100 || (p >= 250 && p < 350);
  } else if (portal) on = (t / 200) % 2;
  else on = (t / 1000) % 2;
  digitalWrite(PIN_STATUS_LED, on);
}
}  // namespace status_led
