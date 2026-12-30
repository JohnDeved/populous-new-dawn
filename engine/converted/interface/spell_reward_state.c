#include "panels.h"

// 004c31e0
/* 4 when the spell is a reward of this level that is not found yet, else 0 */
int spell_reward_state(byte spell) { return game_state.level_spell_rewards & 1 << (spell & 31) ? 4 : 0; }
