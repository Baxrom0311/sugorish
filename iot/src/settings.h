#pragma once
// Flesh xotirada (NVS) saqlanadigan sozlamalar: server manzili va oxirgi qabul qilingan config.
#include <Preferences.h>
#include "config.h"
#if __has_include("secrets.h")
#include "secrets.h"
#endif
#ifndef DEFAULT_HOST
#define DEFAULT_HOST "pump.bakhromdev.uz"
#endif
#ifndef DEFAULT_TOKEN
#define DEFAULT_TOKEN "dev-token"
#endif

namespace settings {
// Server o'zgarmas: portalda so'ralmaydi va xotiraga saqlanmaydi
inline String host = DEFAULT_HOST;
inline uint16_t port = 443;
inline String token = DEFAULT_TOKEN;
inline String configJson;  // serverdan kelgan oxirgi config (oflayn ishlash uchun)

inline void load() {
  Preferences p;
  p.begin("sugorish", true);
  configJson = p.getString("cfg", "");
  p.end();
}

// Foydalanuvchi "https://abc.code.run/" yoki " 192.168.1.5 " yozib yuborishi mumkin: faqat host qolsin
inline String cleanHost(String h) {
  h.trim();
  for (const char* pre : {"https://", "http://", "wss://", "ws://"})
    if (h.startsWith(pre)) h.remove(0, strlen(pre));
  int slash = h.indexOf('/');
  if (slash >= 0) h.remove(slash);
  int colon = h.indexOf(':');  // "host:8000" -> host (port alohida maydonda)
  if (colon >= 0) h.remove(colon);
  return h;
}

// 443 = TLS (wss, masalan Northflank). Boshqa port = oddiy ws (lokal ishlab chiqish)
inline bool useTls() { return port == 443; }

inline void saveServer(const String& rawHost, uint16_t pt, const String& t) {
  String h = cleanHost(rawHost);
  String tk = t;
  tk.trim();
  host = h; port = pt; token = tk;
  Preferences p;
  p.begin("sugorish", false);
  p.putString("host", h);
  p.putUShort("port", pt);
  p.putString("token", tk);
  p.end();
}

inline void saveConfig(const String& json) {
  configJson = json;
  Preferences p;
  p.begin("sugorish", false);
  p.putString("cfg", json);
  p.end();
}

inline void clearAll() {
  Preferences p;
  p.begin("sugorish", false);
  p.clear();
  p.end();
}
}  // namespace settings
