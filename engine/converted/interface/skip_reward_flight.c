#include "flights.h"

// 00483930
/* Space during a reward flight: at once to its end */
void skip_reward_flight(void)
{
  T_mana_flight *mana = &reward_sparkles;
  T_spell_flight *spell = &spell_reward_flight;
  if (mana->active < 2) {
    mana->step = 0;
    PLAN(mana, STEP(0, 0), STEP(5, 12));
    mana->colour_change = 0;
    mana->colour_frames = 0;
    mana->colours[0] = (T_colour_change){0, 8, mana->colours[mana->colour_changes - 1].colour};
    mana->colour_changes = 1;
  }
  if (spell->active) {
    spell->step = 0;
    PLAN(spell, STEP(0, 0), STEP(5, 1));
  }
}
