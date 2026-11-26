#pragma once
#include <Arduino.h>

#define FW_VERSION "0.1.0"
#define DEVICE_ID "esp1"

// WiFi sozlash rejimi (captive portal): telefon/kompyuterdan shu tarmoqqa ulanib, 192.168.4.1 ga kiring
#define SETUP_AP_NAME "Sugorish-Setup"
#define SETUP_AP_PASS "sugorish123"

// --- Pinlar ---
static const uint8_t RELAY_PINS[] = {33, 25, 26, 27};  // IN1 = to'ldirish, IN2..IN4 = zona 1..3
static const uint8_t SOIL_PINS[] = {34, 35, 32};       // ADC1, 3.3V
#define PIN_LEVEL_LOW 13    // float switch: rezervuar BO'SH (LOW = suv yo'q), INPUT_PULLUP
#define PIN_LEVEL_HIGH 14   // float switch: rezervuar TO'LA (LOW = suv to'la), INPUT_PULLUP
#define PIN_STATUS_LED 2   // plata ichidagi ko'k LED: WiFi/server holati (status_led.h)
#define PIN_RESET_BTN 0     // BOOT tugmasi: 5 s bosib turilsa WiFi sozlamalari o'chadi
#define PIN_SDA 21
#define PIN_SCL 22
#define RELAY_ACTIVE_LOW 0

// --- Vaqtlar ---
#define CONTROL_MS 100
#define SENSOR_MS 200
#define TELEMETRY_MS 500
#define DISPLAY_MS 500
#define WS_RECONNECT_MS 2000
#define WS_HEARTBEAT_MS 15000
#define RESET_HOLD_MS 5000
#define POLARITY_HOLD_MIN_MS 2000  // BOOT shuncha bosilsa rele qutbi almashadi (RESET_HOLD_MS dan oldin)
#define POLARITY_HOLD_MAX_MS 4000
