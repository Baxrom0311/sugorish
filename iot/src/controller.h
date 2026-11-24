#pragma once
// Sug'orish mantig'i. Arduino'ga bog'liq emas, shuning uchun kompyuterda testlanadi (pio test -e native).
//
// Kanallar: fill (yer osti suvi -> rezervuar) va 3 ta zona nasosi.
// Xavfsizlik qoidalari (har doim, rejimdan qat'i nazar):
//  - har bir nasos max_run dan uzoq ishlamaydi
//  - rezervuar to'la bo'lsa (sath sensori bor bo'lsa) to'ldirish to'xtaydi
//  - rezervuar bo'sh bo'lsa zona nasoslari to'xtaydi / yoqilmaydi
//  - qo'lda yoqilgan nasos server bilan aloqa uzilsa o'chadi (avto ishlayveradi)
#include <stdint.h>
#include <stdio.h>

namespace sg {

constexpr int ZONES = 3;

enum class Mode : uint8_t { Auto, Manual };
enum class Source : uint8_t { None, Auto, Manual };
enum class Cmd : uint8_t { Ok, Rejected };

struct ZoneCfg {
  bool enabled = true;
  float low = 30;    // shundan quruq bo'lsa yoqiladi (%)
  float high = 45;   // shunga yetganda o'chadi (%)
  uint32_t max_run_s = 120;
  int dry_raw = 3000;
  int wet_raw = 1300;
};

struct Config {
  Mode mode = Mode::Auto;
  bool level_sensors = false;
  uint32_t fill_max_run_s = 600;
  uint32_t cooldown_s = 600;
  uint8_t max_parallel = 1;
  ZoneCfg zones[ZONES];
};

struct Inputs {
  uint32_t now_ms = 0;
  float moisture[ZONES] = {-1, -1, -1};  // <0 = sensor ishlamayapti
  bool level_low = false;                // true = rezervuar bo'sh
  bool level_high = false;               // true = rezervuar to'la
  bool connected = false;                // server bilan aloqa
};

struct Channel {
  bool on = false;
  Source src = Source::None;
  uint32_t started_ms = 0;
  uint32_t stopped_ms = 0;
  bool has_stopped = false;
};

using LogFn = void (*)(const char* msg);

class Controller {
 public:
  Config cfg;
  Channel fill;
  Channel zone[ZONES];
  LogFn log = nullptr;

  // target: 0 = fill, 1..3 = zona
  Cmd command(int target, bool on, const Inputs& in) {
    if (target < 0 || target > ZONES) return Cmd::Rejected;
    if (!on) {
      stop(channel(target), in.now_ms, target, "qo'lda o'chirildi");
      return Cmd::Ok;
    }
    if (target == 0) {
      if (cfg.level_sensors && in.level_high) return reject("rezervuar to'la");
      start(fill, in.now_ms, Source::Manual, target, "qo'lda yoqildi");
    } else {
      if (cfg.level_sensors && in.level_low) return reject("rezervuar bo'sh");
      if (!zone_on(target - 1) && running_zones() >= cfg.max_parallel) return reject("boshqa zona ishlayapti");
      start(zone[target - 1], in.now_ms, Source::Manual, target, "qo'lda yoqildi");
    }
    return Cmd::Ok;
  }

  void set_mode(Mode m, uint32_t now_ms) {
    cfg.mode = m;
    if (m == Mode::Manual) {  // avto boshlagan nasoslar to'xtaydi
      if (fill.on && fill.src == Source::Auto) stop(fill, now_ms, 0, "avto rejim o'chdi");
      for (int i = 0; i < ZONES; i++)
        if (zone[i].on && zone[i].src == Source::Auto) stop(zone[i], now_ms, i + 1, "avto rejim o'chdi");
    }
  }

  void update(const Inputs& in) {
    const uint32_t now = in.now_ms;

    // 1) Xavfsizlik
    if (cfg.level_sensors && in.level_high && fill.on) stop(fill, now, 0, "rezervuar to'ldi");
    if (fill.on && elapsed(fill, now) >= cfg.fill_max_run_s * 1000UL) stop(fill, now, 0, "vaqt tugadi");
    if (fill.on && fill.src == Source::Manual && !in.connected) stop(fill, now, 0, "aloqa uzildi");

    for (int i = 0; i < ZONES; i++) {
      Channel& z = zone[i];
      if (!z.on) continue;
      if (!cfg.zones[i].enabled) stop(z, now, i + 1, "zona o'chirilgan");
      else if (cfg.level_sensors && in.level_low) stop(z, now, i + 1, "rezervuar bo'sh");
      else if (elapsed(z, now) >= cfg.zones[i].max_run_s * 1000UL) stop(z, now, i + 1, "vaqt tugadi");
      else if (z.src == Source::Manual && !in.connected) stop(z, now, i + 1, "aloqa uzildi");
    }

    if (cfg.mode != Mode::Auto) return;

    // 2) Avto: zonalar
    for (int i = 0; i < ZONES; i++) {
      Channel& z = zone[i];
      const ZoneCfg& zc = cfg.zones[i];
      float m = in.moisture[i];
      if (!zc.enabled || m < 0) {
        if (z.on && z.src == Source::Auto) stop(z, now, i + 1, "sensor yo'q");
        continue;
      }
      if (z.on) {
        if (z.src == Source::Auto && m >= zc.high) stop(z, now, i + 1, "namlik yetarli");
      } else if (m < zc.low && cooled_down(z, now) && running_zones() < cfg.max_parallel &&
                 !(cfg.level_sensors && in.level_low)) {
        start(z, now, Source::Auto, i + 1, "avto yoqildi");
      }
    }

    // 3) Avto: rezervuarni to'ldirish (faqat sath sensori bo'lsa)
    if (cfg.level_sensors && !fill.on && in.level_low && !in.level_high && cooled_down(fill, now, 30))
      start(fill, now, Source::Auto, 0, "avto yoqildi");
  }

  bool zone_on(int i) const { return zone[i].on; }
  int running_zones() const {
    int n = 0;
    for (const auto& z : zone) n += z.on;
    return n;
  }

 private:
  Channel& channel(int target) { return target == 0 ? fill : zone[target - 1]; }
  static uint32_t elapsed(const Channel& c, uint32_t now) { return now - c.started_ms; }
  bool cooled_down(const Channel& c, uint32_t now, uint32_t min_s = 0) const {
    if (!c.has_stopped) return true;
    uint32_t need = (min_s > cfg.cooldown_s ? min_s : cfg.cooldown_s) * 1000UL;
    return now - c.stopped_ms >= need;
  }
  void start(Channel& c, uint32_t now, Source s, int target, const char* why) {
    if (c.on) return;
    c.on = true;
    c.src = s;
    c.started_ms = now;
    note(target, why);
  }
  void stop(Channel& c, uint32_t now, int target, const char* why) {
    if (!c.on) return;
    c.on = false;
    c.src = Source::None;
    c.stopped_ms = now;
    c.has_stopped = true;
    note(target, why);
  }
  Cmd reject(const char* why) {
    if (log) log(why);
    return Cmd::Rejected;
  }
  void note(int target, const char* why) {
    if (!log) return;
    char buf[80];
    if (target == 0) snprintf(buf, sizeof buf, "To'ldirish nasosi: %s", why);
    else snprintf(buf, sizeof buf, "Zona %d nasosi: %s", target, why);
    log(buf);
  }
};

}  // namespace sg
