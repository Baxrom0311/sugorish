// Capacitive Soil Moisture Sensor v1.2 sinovi va kalibrovkasi (3 ta sensor).
// Ulanish: VCC -> 3.3V, GND -> GND, AOUT -> pastdagi pinlar (hammasi ADC1).
//
// Kalibrovka: DRY ni quruq havoda, WET ni suvga (chiziqqacha) botirib serialdan raw qiymatni o'qing,
// so'ng DRY_RAW / WET_RAW ni yangilang. Serialda min/max ham chiqadi. 'r' = min/max ni nolga tushirish.
#include <Arduino.h>
#include <LiquidCrystal_I2C.h>
#include <Wire.h>

static const uint8_t SENSOR_PINS[] = {34, 35, 32};
#define DRY_RAW 3000  // havoda (taxminiy, kalibrovka qiling)
#define WET_RAW 1300  // suvda (taxminiy, kalibrovka qiling)
#define SAMPLES 16
#define PERIOD_MS 500

static const uint8_t N = sizeof(SENSOR_PINS);
int rawMin[sizeof(SENSOR_PINS)], rawMax[sizeof(SENSOR_PINS)];
LiquidCrystal_I2C* lcd = nullptr;

void resetMinMax() {
  for (uint8_t i = 0; i < N; i++) { rawMin[i] = 4095; rawMax[i] = 0; }
}

void lcdLine(uint8_t row, String s) {
  if (!lcd) return;
  static const uint8_t rowAddr[4] = {0x00, 0x40, 0x10, 0x50};
  lcd->command(0x80 | rowAddr[row]);
  while (s.length() < 16) s += ' ';
  lcd->print(s.substring(0, 16));
}

int readRaw(uint8_t pin) {
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) sum += analogRead(pin);
  return sum / SAMPLES;
}

float toPercent(int raw) {
  return constrain((DRY_RAW - raw) * 100.0f / (DRY_RAW - WET_RAW), 0.0f, 100.0f);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  for (uint8_t i = 0; i < N; i++) analogSetPinAttenuation(SENSOR_PINS[i], ADC_11db);  // 0..3.3V
  resetMinMax();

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
  Serial.printf("[sensor] %u ta sensor, LCD: %s. 'r' = min/max nolga\n", N, lcd ? "bor" : "yo'q");
  lcdLine(0, "NAMLIK SENSOR");
}

void loop() {
  if (Serial.available() && Serial.read() == 'r') resetMinMax();

  static uint32_t last = 0;
  if (millis() - last < PERIOD_MS) return;
  last = millis();

  for (uint8_t i = 0; i < N; i++) {
    int raw = readRaw(SENSOR_PINS[i]);
    rawMin[i] = min(rawMin[i], raw);
    rawMax[i] = max(rawMax[i], raw);
    float pct = toPercent(raw);
    Serial.printf("S%u GPIO%-2u raw=%4d  %5.1f%%  [min %4d  max %4d]\n", i + 1, SENSOR_PINS[i], raw, pct, rawMin[i], rawMax[i]);
    lcdLine(i + 1, "S" + String(i + 1) + " " + String(raw) + " " + String(pct, 0) + "%");
  }
  Serial.println();
}
