// What the player sees after a mission.
#include "files/files.h"
#include "tribes/tribes.h"

static u32 *statistics_of(TribeId tribe) { return game_state.statistics[i32(tribe)]; }

// 0041b520
GAME_FUNCTION void clear_tribe_statistics(TribeId tribe) {
  for (int row = 0; row < statistic_kinds; row++) statistics_of(tribe)[row] = 0;
  game_state.level_clock = timeGetTime();
}

// 0041b550
GAME_FUNCTION void add_tribe_statistic(TribeId tribe, Statistic statistic, i32 amount) {
  if (tribe != TribeId::nobody) statistics_of(tribe)[i32(statistic)] += amount;
}

// 0041b580
GAME_FUNCTION void count_permanent_reward(TribeId tribe, Statistic statistic, u8 model) {
  if (tribe == TribeId::nobody) return;
  u32 &known = statistics_of(tribe)[i32(statistic)];
  const u32 bit = 1 << (model & 31);
  if (known & bit) return;
  known |= bit;
  statistics_of(tribe)[i32(Statistic::permanent_rewards)]++;
}
