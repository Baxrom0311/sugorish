// LCD 1604A (16x4) + I2C adapter (PCF8574) sinovi.
// ESP32 ulanishi: SDA -> GPIO21, SCL -> GPIO22, VCC -> 5V, GND -> GND
#include <Arduino.h>
#include <LiquidCrystal_I2C.h>
#include <Wire.h>

#define PIN_SDA 21
#define PIN_SCL 22
#define COLS 16
#define ROWS 4

LiquidCrystal_I2C* lcd = nullptr;
uint8_t addr = 0;

// I2C ni skanerlab, birinchi topilgan qurilma manzilini qaytaradi
uint8_t scanI2C() {
  uint8_t found = 0;
  Serial.println("[i2c] skanerlanmoqda...");
  for (uint8_t a = 1; a < 127; a++) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      Serial.printf("[i2c] topildi: 0x%02X\n", a);
      if (!found) found = a;
    }
  }
  return found;
}

// Kutubxonaning setCursor() i qator manzillarini 20x4 ekran uchun qat'iy yozgan (0x14/0x54).
// 16x4 (1604A) da 3-4 qatorlar 0x10/0x50 dan boshlanadi, shuning uchun kursorni o'zimiz qo'yamiz.
void line(uint8_t row, const String& s) {
  static const uint8_t rowAddr[ROWS] = {0x00, 0x40, 0x10, 0x50};
  lcd->command(0x80 | rowAddr[row]);
  String t = s;
  while (t.length() < COLS) t += ' ';  // eski belgilarni o'chirish
  lcd->print(t.substring(0, COLS));
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Wire.begin(PIN_SDA, PIN_SCL);

  addr = scanI2C();
  if (!addr) {
    Serial.println("[xato] I2C qurilma topilmadi. SDA/SCL/VCC/GND ni tekshiring.");
    return;
  }

  lcd = new LiquidCrystal_I2C(addr, COLS, ROWS);
  lcd->init();
  lcd->backlight();
  lcd->clear();
  // To'liq 16x4 sinov: har qator 16 belgi, chekkalarda | belgisi
  line(0, "|==============|");
  line(1, "|0123456789ABCD|");
  line(2, "|abcdefghijklmn|");
  line(3, "|==============|");
  delay(5000);
  line(0, "LCD 1604A OK");
  line(1, "I2C addr: 0x" + String(addr, HEX));
  line(2, "");
  line(3, "Sugorish tizimi");
  Serial.printf("[lcd] ishga tushdi, manzil 0x%02X\n", addr);
}

void loop() {
  if (!lcd) {  // topilmasa har 3 s da qayta skanerlaymiz
    delay(3000);
    if ((addr = scanI2C())) ESP.restart();
    return;
  }
  static uint32_t n = 0;
  line(2, "Soniya: " + String(n++));
  delay(1000);
}
