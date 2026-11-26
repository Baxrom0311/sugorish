#include <Arduino.h>
#include "config.h"
#include "controller.h"
#include "display.h"
#include "hardware.h"
#include "health.h"
#include "net.h"
#include "settings.h"
#include "status_led.h"
#include "wifi_setup.h"

static sg::Controller controller;

static sg::Inputs readInputs() {
  sg::Inputs in;
  in.now_ms = millis();
  for (int i = 0; i < sg::ZONES; i++) in.moisture[i] = hw::moisture[i];
  if (controller.cfg.level_sensors) {
    in.level_low = hw::levelLow();
    in.level_high = hw::levelHigh();
  }
  in.connected = net::connected;
  return in;
}

static void onLog(const char* msg) {
  net::sendEvent(msg);
  net::dirty = true;
}

static uint32_t polarityMsgUntil = 0;
static const char* polarityMsg = "";

static void updateDisplay() {
  bool wifi = WiFi.status() == WL_CONNECTED;
  // 1-3 qatorlar: zonalar namligi, 4-qator: WiFi holati
  for (int i = 0; i < sg::ZONES; i++) {
    String v = hw::moisture[i] >= 0 ? String((int)(hw::moisture[i] + 0.5f)) + "%" : String("--");
    display::line(i, "NAMLIK " + String(i + 1) + ": " + v);
  }
  display::line(3, wifi ? "WIFI:OK" : "WIFI:NO");
  // Qutb almashtirilganda 3 soniya natija 4-qatorda ko'rsatiladi
  if (millis() < polarityMsgUntil) display::line(3, polarityMsg);
}

// BOOT tugmasi 2-4 s bosilib qo'yib yuborilsa: rele qutbi almashadi (teskari ishlaydigan modul uchun).
// Tasodifan tegib ketmasligi uchun qisqa bosish hisobga olinmaydi, ishlab turgan nasos bo'lsa ham rad etiladi
// (qutb almashsa, "o'chiq" relelar jismonan yonib qolishi mumkin). 5 s bosilsa WiFi sozlamalari o'chadi (wifi_setup).
static void checkPolarityButton() {
  static uint32_t downSince = 0;
  if (digitalRead(PIN_RESET_BTN) == LOW) {
    if (!downSince) downSince = millis();
  } else if (downSince) {
    uint32_t held = millis() - downSince;
    downSince = 0;
    if (held < POLARITY_HOLD_MIN_MS || held > POLARITY_HOLD_MAX_MS) return;
    if (controller.fill.on || controller.running_zones() > 0) {
      polarityMsg = "Nasos ishlayapti";
    } else {
      hw::togglePolarity();
      polarityMsg = hw::activeLow ? "Rele: LOW=YOQIQ" : "Rele: HIGH=YOQIQ";
      Serial.printf("[rele] qutb: %s\n", hw::activeLow ? "LOW = yoqiq" : "HIGH = yoqiq");
    }
    polarityMsgUntil = millis() + 3000;
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RESET_BTN, INPUT_PULLUP);
  status_led::begin();
  hw::begin();  // birinchi navbatda relelar o'chiq holatda
  display::begin();
  Serial.printf("[rele] qutb: %s, 1-rele teskari\n", hw::activeLow ? "LOW=yoqiq" : "HIGH=yoqiq");
  display::lines("Sugorish tizimi", "ASOSIY v" FW_VERSION, __DATE__, __TIME__);
  Serial.println("\n[boot] ASOSIY dastur v" FW_VERSION " yig'ildi: " __DATE__ " " __TIME__);

  settings::load();
  net::loadSavedConfig(controller);
  controller.log = onLog;
  net::ctl = &controller;
  net::readInputs = readInputs;

  wifi_setup::begin();  // saqlangan WiFi'ga ulanishni kutishi mumkin (~20 s), watchdog undan keyin yoqiladi
  health::begin(wifi_setup::portalActive());
}

void loop() {
  wifi_setup::loop();
  wifi_setup::checkResetButton();
  checkPolarityButton();
  net::loop();
  health::loop(controller, wifi_setup::portalActive());
  status_led::loop(wifi_setup::portalActive(), WiFi.status() == WL_CONNECTED, net::connected);

  uint32_t now = millis();

  static uint32_t tSensor = 0;
  if (now - tSensor >= SENSOR_MS) {
    tSensor = now;
    hw::readSoil(controller.cfg);
  }

  static uint32_t tControl = 0;
  if (now - tControl >= CONTROL_MS) {
    tControl = now;
    controller.update(readInputs());
    hw::apply(controller);
  }

  static uint32_t tTele = 0;
  if (net::dirty || now - tTele >= TELEMETRY_MS) {
    tTele = now;
    net::sendTelemetry(controller);
  }

  static uint32_t tDisp = 0;
  if (now - tDisp >= DISPLAY_MS) {
    tDisp = now;
    // Relelar almashganda ekranni to'liq tiklaymiz, aks holda har 5 s da qatorlarni qayta yozamiz
    static bool lastRelays[hw::N_RELAYS] = {};
    bool changed = false;
    for (int k = 0; k < hw::N_RELAYS; k++) {
      if (lastRelays[k] != hw::relayState[k]) changed = true;
      lastRelays[k] = hw::relayState[k];
    }
    static uint32_t tRefresh = 0;
    if (changed) { display::reinit(); tRefresh = now; }
    else if (now - tRefresh > 5000) { display::refresh(); tRefresh = now; }
    updateDisplay();
  }
}
