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

static void updateDisplay() {
  const auto& c = controller;
  bool wifi = WiFi.status() == WL_CONNECTED;
  if (wifi_setup::portalActive() && !wifi) {
    display::line(0, "WiFi sozlash");
    display::line(1, "WiFi: " SETUP_AP_NAME);
  } else {
    display::line(0, String("W:") + (wifi ? "OK" : "--") + " S:" + (net::connected ? "OK" : "--") +
                         (c.cfg.mode == sg::Mode::Auto ? "  AVTO" : " QOLDA"));

    String p = "Nasos";
    for (int i = 0; i < sg::ZONES; i++) p += " " + String(i + 1) + (c.zone[i].on ? "*" : "-");
    display::line(1, p);
  }

  // 3-qator: uchala zona namligi, masalan "Nam:100 33 31%" (eng uzun holati 16 belgi). Sensor yo'q bo'lsa "--".
  String m = "Nam:";
  for (int i = 0; i < sg::ZONES; i++) {
    String v = hw::moisture[i] >= 0 ? String((int)(hw::moisture[i] + 0.5f)) : String("--");
    m += (i ? " " : "") + v;
  }
  display::line(2, m + "%");
  display::line(3, wifi ? "wifi:OK" : "wifi:NO");
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RESET_BTN, INPUT_PULLUP);
  status_led::begin();
  hw::begin();  // birinchi navbatda relelar o'chiq holatda
  display::begin();
  display::lines("Sugorish tizimi", "v" FW_VERSION);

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
    updateDisplay();
  }
}
