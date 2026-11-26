// Rele moduli sinovi (ESP32). Boshlanishda hamma rele O'CHIQ.
//
// Ulanish: modul VCC -> 5V (yoki 3.3V, modulga qarab), GND -> GND, IN1..INn -> pastdagi pinlar.
// Avto rejim: rele har BLINK_MS da yonadi/o'chadi.
// Serial buyruqlar (115200): 1..4 = shu releni almashtirish, a = hammasi yoqiq, o = hammasi o'chiq,
// s = avtomatik ketma-ket sinovni yoqish/o'chirish.
// LCD (SDA=21, SCL=22) ulangan bo'lsa, rele holati ekranda ham chiqadi.
#include <Arduino.h>
#include <LiquidCrystal_I2C.h>
#include <Wire.h>

// --- Sozlama ---
static const uint8_t RELAY_PINS[] = {33, 25, 26, 27};  // IN1..IN4
#define RELAY_ACTIVE_LOW 1  // ko'p modullarda IN=LOW bo'lsa rele yonadi
#define BLINK_MS 8000       // avto rejimda har bir holat (yoqiq / o'chiq) davomiyligi, ms
// ---------------

static const uint8_t N = sizeof(RELAY_PINS);
bool state[sizeof(RELAY_PINS)] = {};
bool autoRun = true;

LiquidCrystal_I2C* lcd = nullptr;

void lcdLine(uint8_t row, String s) {
  if (!lcd) return;
  static const uint8_t rowAddr[4] = {0x00, 0x40, 0x10, 0x50};  // 1604A uchun to'g'ri manzillar
  lcd->command(0x80 | rowAddr[row]);
  while (s.length() < 16) s += ' ';
  lcd->print(s.substring(0, 16));
}

void show() {
  lcdLine(0, "RELE SINOVI");
  String r = "";
  for (uint8_t i = 0; i < N; i++) r += String(i + 1) + (state[i] ? "*" : "-") + " ";
  lcdLine(1, r);
  lcdLine(2, autoRun ? "rejim: avto" : "rejim: qo'lda");
  lcdLine(3, "* yoqiq - o'chiq");
}

void setRelay(uint8_t i, bool on) {
  state[i] = on;
  digitalWrite(RELAY_PINS[i], (on != (bool)RELAY_ACTIVE_LOW) ? HIGH : LOW);
  Serial.printf("[rele] %u (GPIO%u) -> %s\n", i + 1, RELAY_PINS[i], on ? "YOQIQ" : "O'CHIQ");
  show();
}

void setAll(bool on) {
  for (uint8_t i = 0; i < N; i++) setRelay(i, on);
}

void setup() {
  // Pinni OUTPUT qilishdan OLDIN o'chiq sathni yozamiz, shunda rele "chiqib ketmaydi"
  for (uint8_t i = 0; i < N; i++) {
    digitalWrite(RELAY_PINS[i], RELAY_ACTIVE_LOW ? HIGH : LOW);
    pinMode(RELAY_PINS[i], OUTPUT);
  }
  Serial.begin(115200);
  delay(300);

  Wire.begin(21, 22);
  for (uint8_t a : {0x27, 0x3F}) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      lcd = new LiquidCrystal_I2C(a, 16, 4);
      lcd->init();
      lcd->backlight();
      lcd->clear();
      break;
    }
  }
  Serial.printf("[rele] %u ta kanal, LCD: %s\n", N, lcd ? "bor" : "yo'q");
  Serial.println("[rele] buyruqlar: 1..4 almashtirish, a hammasi yoqiq, o hammasi o'chiq, s avto rejim");
  show();
}

// Diagnostika: har BLINK_MS da pin holati 3 xil bo'lib aylanadi. LCD 4-qatorida qaysi holat ko'rsatiladi.
//   HIGH (3,3 V) -> LOW (0 V) -> BO'SH (INPUT, ulanmagan)
// Har holatda relelar yonganmi yoki o'chganmi, shuni kuzating.
void autoStep() {
  static uint32_t last = 0;
  static uint8_t phase = 2;
  if (millis() - last < BLINK_MS && last) return;
  last = millis();
  phase = (phase + 1) % 3;
  const char* names[3] = {"HIGH 3.3V", "LOW  0V", "BOSH(INPUT)"};
  for (uint8_t i = 0; i < N; i++) {
    if (phase == 2) pinMode(RELAY_PINS[i], INPUT);
    else { digitalWrite(RELAY_PINS[i], phase == 0 ? HIGH : LOW); pinMode(RELAY_PINS[i], OUTPUT); }
  }
  Serial.printf("[tashxis] pinlar: %s\n", names[phase]);
  lcdLine(0, "RELE TASHXISI");
  lcdLine(1, "Pinlar holati:");
  lcdLine(2, names[phase]);
  lcdLine(3, "yoqiq/o'chiq?");
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c >= '1' && c < '1' + N) {
      autoRun = false;
      setRelay(c - '1', !state[c - '1']);
    } else if (c == 'a') {
      autoRun = false;
      setAll(true);
    } else if (c == 'o') {
      autoRun = false;
      setAll(false);
    } else if (c == 's') {
      autoRun = !autoRun;
      setAll(false);
      Serial.printf("[rele] avto rejim: %s\n", autoRun ? "yoqildi" : "o'chirildi");
    }
  }
  if (autoRun) autoStep();
}
