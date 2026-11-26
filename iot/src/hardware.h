#pragma once
// Sensorlar, relelar, sath sensori.
#include <Arduino.h>
#include "config.h"
#include <Preferences.h>
#include "controller.h"

namespace hw {
constexpr int N_RELAYS = sizeof(RELAY_PINS);
inline float moisture[sg::ZONES] = {-1, -1, -1};
inline int raw[sg::ZONES] = {0, 0, 0};
inline bool relayState[N_RELAYS] = {};

// Rele qutbi: true = pin LOW bo'lsa rele yonadi (ko'p optron modullar). Modul teskari ishlasa,
// qurilmadagi BOOT tugmasi qisqa bosiladi: qutb almashadi va xotiraga saqlanadi.
inline bool activeLow = RELAY_ACTIVE_LOW;

// Rele kanallarining jismoniy ulanishi bir xil emas: 1-rele (yer osti suvi nasosi) qolganlarga teskari ishlaydi
constexpr bool INVERTED[] = {true, false, false, false};

inline void drive(int i, bool on) {
  if (INVERTED[i]) on = !on;
  if (activeLow) {
    // "O'chiq"da pinni bo'shatamiz (INPUT): 5 V li modulga 3,3 V HIGH releni to'liq o'chirmasligi mumkin
    if (on) { digitalWrite(RELAY_PINS[i], LOW); pinMode(RELAY_PINS[i], OUTPUT); }
    else pinMode(RELAY_PINS[i], INPUT);
  } else {
    digitalWrite(RELAY_PINS[i], on ? HIGH : LOW);
    pinMode(RELAY_PINS[i], OUTPUT);
  }
}

inline void setRelay(int i, bool on) {
  if (relayState[i] == on) return;
  relayState[i] = on;
  drive(i, on);
}

// Qutb almashtirilgach barcha relelarni joriy holatga qayta o'rnatadi
inline void togglePolarity() {
  activeLow = !activeLow;
  Preferences p;
  p.begin("sugorish", false);
  p.putBool("rel_low", activeLow);
  p.end();
  for (int i = 0; i < N_RELAYS; i++) drive(i, relayState[i]);
}

inline void begin() {
  Preferences p;
  p.begin("sugorish", true);
  activeLow = p.getBool("rel_low", RELAY_ACTIVE_LOW);
  p.end();
  // Boshida hamma rele o'chiq
  for (int i = 0; i < N_RELAYS; i++) drive(i, false);
  analogReadResolution(12);
  for (uint8_t p2 : SOIL_PINS) analogSetPinAttenuation(p2, ADC_11db);
  pinMode(PIN_LEVEL_LOW, INPUT_PULLUP);
  pinMode(PIN_LEVEL_HIGH, INPUT_PULLUP);
}

// Sensor uzilgan/qisqa tutashgan bo'lsa (raw ~0 yoki ~4095) namlik = -1 (yaroqsiz)
inline void readSoil(const sg::Config& cfg) {
  for (int i = 0; i < sg::ZONES; i++) {
    long sum = 0;
    for (int k = 0; k < 16; k++) sum += analogRead(SOIL_PINS[i]);
    int r = sum / 16;
    raw[i] = r;
    if (r < 100 || r > 4000) {
      moisture[i] = -1;
      continue;
    }
    const auto& z = cfg.zones[i];
    float pct = constrain((z.dry_raw - r) * 100.0f / (float)(z.dry_raw - z.wet_raw), 0.0f, 100.0f);
    // yengil silliqlash: sakrashlarda nasos tebranmasin
    moisture[i] = moisture[i] < 0 ? pct : moisture[i] * 0.7f + pct * 0.3f;
  }
}

// Float switch: LOW = suv bor (kontakt yopiq). Sath sensori yoqilgan bo'lsagina ishlatiladi.
inline bool levelLow() { return digitalRead(PIN_LEVEL_LOW) == HIGH; }    // pastki float ochiq = bo'sh
inline bool levelHigh() { return digitalRead(PIN_LEVEL_HIGH) == LOW; }   // yuqori float yopiq = to'la

inline void apply(const sg::Controller& c) {
  setRelay(0, c.fill.on);
  for (int i = 0; i < sg::ZONES; i++) setRelay(i + 1, c.zone[i].on);
}
}  // namespace hw
