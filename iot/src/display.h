#pragma once
// LCD 1604A (I2C). Kutubxonaning setCursor() i 3-4 qatorni 4 belgi siljitadi, shuning uchun
// qator manzillarini o'zimiz beramiz (0x00, 0x40, 0x10, 0x50).
#include <LiquidCrystal_I2C.h>
#include <Wire.h>
#include "config.h"

namespace display {
inline LiquidCrystal_I2C* lcd = nullptr;
inline String shown[4];

inline void begin() {
  Wire.begin(PIN_SDA, PIN_SCL);
  for (uint8_t a : {0x27, 0x3F}) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      lcd = new LiquidCrystal_I2C(a, 16, 4);
      lcd->init();
      lcd->backlight();
      lcd->clear();
      return;
    }
  }
}

inline void line(uint8_t row, String s) {
  if (!lcd) return;
  static const uint8_t addr[4] = {0x00, 0x40, 0x10, 0x50};
  while (s.length() < 16) s += ' ';
  s = s.substring(0, 16);
  if (s == shown[row]) return;  // faqat o'zgargan qatorni yangilaymiz (miltillamasin)
  shown[row] = s;
  lcd->command(0x80 | addr[row]);
  lcd->print(s);
}

// Rele/nasos kommutatsiyasi I2C'ga halaqit berib ekranni buzishi mumkin: keshni tozalab hamma qatorni qayta yozamiz
inline void refresh() { for (auto& x : shown) x = ""; }

// To'liq qayta ishga tushirish (I2C sinxronligi yo'qolganda). ~1 s davom etadi, shuning uchun kamdan-kam chaqiriladi.
inline void reinit() {
  if (!lcd) return;
  lcd->init();
  lcd->backlight();
  lcd->clear();
  refresh();
}

inline void lines(const String& a, const String& b = "", const String& c = "", const String& d = "") {
  line(0, a); line(1, b); line(2, c); line(3, d);
}
}  // namespace display
