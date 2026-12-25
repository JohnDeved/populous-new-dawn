#include "panels.h"

// 0040abc0
/* 4 when the building is a reward of this level that is not found yet, else 0 */
int building_reward_state(byte model) { return game_state.level_building_rewards & 1 << (model & 31) ? 4 : 0; }
