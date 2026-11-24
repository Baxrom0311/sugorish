#include <unity.h>
#include "controller.h"

using namespace sg;

static Inputs in;
static Controller c;

void setUp() {
  c = Controller();
  in = Inputs();
  in.connected = true;
  in.now_ms = 1000;
  for (int i = 0; i < ZONES; i++) in.moisture[i] = 60;
}
void tearDown() {}

static void step(uint32_t ms) {
  in.now_ms += ms;
  c.update(in);
}

void test_dry_zone_starts_and_stops_at_high() {
  in.moisture[0] = 20;
  step(0);
  TEST_ASSERT_TRUE(c.zone[0].on);
  in.moisture[0] = 46;
  step(1000);
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_hysteresis_no_restart_between_low_and_high() {
  in.moisture[0] = 20;
  step(0);
  in.moisture[0] = 35;  // low va high orasida: ishlashda davom etadi
  step(1000);
  TEST_ASSERT_TRUE(c.zone[0].on);
}

void test_max_run_stops_pump() {
  in.moisture[0] = 20;
  step(0);
  step(c.cfg.zones[0].max_run_s * 1000UL);
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_cooldown_blocks_restart() {
  in.moisture[0] = 20;
  step(0);
  step(c.cfg.zones[0].max_run_s * 1000UL);  // vaqt tugab to'xtadi
  step(1000);
  TEST_ASSERT_FALSE(c.zone[0].on);  // cooldown
  step(c.cfg.cooldown_s * 1000UL);
  TEST_ASSERT_TRUE(c.zone[0].on);
}

void test_only_one_zone_at_a_time() {
  in.moisture[0] = in.moisture[1] = 10;
  step(0);
  TEST_ASSERT_EQUAL(1, c.running_zones());
  TEST_ASSERT_TRUE(c.zone[0].on);
}

void test_max_parallel_allows_more() {
  c.cfg.max_parallel = 3;
  in.moisture[0] = in.moisture[1] = 10;
  step(0);
  TEST_ASSERT_EQUAL(2, c.running_zones());
}

void test_invalid_sensor_never_starts() {
  in.moisture[0] = -1;
  step(0);
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_empty_reservoir_blocks_and_stops_zones() {
  c.cfg.level_sensors = true;
  in.moisture[0] = 10;
  step(0);
  TEST_ASSERT_TRUE(c.zone[0].on);
  in.level_low = true;
  step(100);
  TEST_ASSERT_FALSE(c.zone[0].on);
  TEST_ASSERT_EQUAL(Cmd::Rejected, c.command(2, true, in));
}

void test_fill_auto_starts_when_low_and_stops_when_full() {
  c.cfg.level_sensors = true;
  in.level_low = true;
  step(0);
  TEST_ASSERT_TRUE(c.fill.on);
  in.level_low = false;
  step(1000);
  TEST_ASSERT_TRUE(c.fill.on);  // oraliq holat: davom
  in.level_high = true;
  step(1000);
  TEST_ASSERT_FALSE(c.fill.on);
}

void test_fill_never_auto_without_level_sensors() {
  in.level_low = true;
  step(0);
  TEST_ASSERT_FALSE(c.fill.on);
}

void test_full_reservoir_stops_manual_fill_and_rejects_start() {
  c.cfg.level_sensors = true;
  TEST_ASSERT_EQUAL(Cmd::Ok, c.command(0, true, in));
  in.level_high = true;
  step(10);
  TEST_ASSERT_FALSE(c.fill.on);
  TEST_ASSERT_EQUAL(Cmd::Rejected, c.command(0, true, in));
}

void test_fill_max_run() {
  c.command(0, true, in);
  step(c.cfg.fill_max_run_s * 1000UL);
  TEST_ASSERT_FALSE(c.fill.on);
}

void test_manual_stops_when_disconnected_auto_does_not() {
  c.cfg.max_parallel = 3;
  in.moisture[1] = 10;
  step(0);  // zona 2 avto
  c.command(1, true, in);  // zona 1 qo'lda
  TEST_ASSERT_TRUE(c.zone[0].on && c.zone[1].on);
  in.connected = false;
  step(100);
  TEST_ASSERT_FALSE(c.zone[0].on);
  TEST_ASSERT_TRUE(c.zone[1].on);
}

void test_manual_mode_stops_auto_and_does_not_start() {
  in.moisture[0] = 10;
  step(0);
  TEST_ASSERT_TRUE(c.zone[0].on);
  c.set_mode(Mode::Manual, in.now_ms);
  TEST_ASSERT_FALSE(c.zone[0].on);
  step(5000);
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_manual_command_works_in_auto_mode_and_is_not_stopped_by_moisture() {
  in.moisture[0] = 90;  // juda nam
  TEST_ASSERT_EQUAL(Cmd::Ok, c.command(1, true, in));
  step(1000);
  TEST_ASSERT_TRUE(c.zone[0].on);  // qo'lda yoqilgan: faqat max_run / qo'lda o'chirish
  c.command(1, false, in);
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_millis_overflow() {
  in.now_ms = 0xFFFFFFFFu - 500;
  in.moisture[0] = 20;
  c.update(in);
  TEST_ASSERT_TRUE(c.zone[0].on);
  in.moisture[0] = 50;
  step(1000);  // now_ms aylanib o'tdi
  TEST_ASSERT_FALSE(c.zone[0].on);
}

void test_bad_target_rejected() {
  TEST_ASSERT_EQUAL(Cmd::Rejected, c.command(4, true, in));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_dry_zone_starts_and_stops_at_high);
  RUN_TEST(test_hysteresis_no_restart_between_low_and_high);
  RUN_TEST(test_max_run_stops_pump);
  RUN_TEST(test_cooldown_blocks_restart);
  RUN_TEST(test_only_one_zone_at_a_time);
  RUN_TEST(test_max_parallel_allows_more);
  RUN_TEST(test_invalid_sensor_never_starts);
  RUN_TEST(test_empty_reservoir_blocks_and_stops_zones);
  RUN_TEST(test_fill_auto_starts_when_low_and_stops_when_full);
  RUN_TEST(test_fill_never_auto_without_level_sensors);
  RUN_TEST(test_full_reservoir_stops_manual_fill_and_rejects_start);
  RUN_TEST(test_fill_max_run);
  RUN_TEST(test_manual_stops_when_disconnected_auto_does_not);
  RUN_TEST(test_manual_mode_stops_auto_and_does_not_start);
  RUN_TEST(test_manual_command_works_in_auto_mode_and_is_not_stopped_by_moisture);
  RUN_TEST(test_millis_overflow);
  RUN_TEST(test_bad_target_rejected);
  return UNITY_END();
}
