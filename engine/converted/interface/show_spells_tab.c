#include "panels.h"

// 0044bb30
/* Open the Spells tab */
void show_spells_tab(void)
{
  button_to_press = 38;
  spell_shots_moved = 1;
  step_hud();
}
