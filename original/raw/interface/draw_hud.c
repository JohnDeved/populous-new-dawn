#include "panels.h"

// 0044ac00
/* Panels open and close. Then the original draws them, which happens outside, and keeps the two
   numbers of the population meter for its tooltip */
void draw_hud(void)
{
  for (int place = 1; place < open_panel_end; place++) {
    T_panel *panel = &panels[open_panels[place].panel];
    if (panel->phase == PANEL_OPENS) {
      if (panel->frames == 0) {
        panel->frames = 1;
      } else if (--panel->frames == 0) {
        panel->frames = panel_table[panel->kind].frames;
        if (panel->frames == 0) panel->frames = 1;
        panel->phase = PANEL_OPEN;
      }
    } else if (panel->phase == PANEL_CLOSES && (panel->frames == 0 || --panel->frames <= 0)) {
      close_panel(panel->id);
    }
  }
  housing_room_shown = population_capacity(&game_state.tribes[player_tribe]);
  people_shown = population_used(&game_state.tribes[player_tribe]);
}
