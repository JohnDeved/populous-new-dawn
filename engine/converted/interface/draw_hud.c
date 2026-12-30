#include "panels.h"

// 0044ac00
/* Panels open and close, and tabs that a script disabled work again, except in the tutorial. The
   original also draws the panels, which happens outside, and keeps the two numbers of the
   population meter for its tooltip */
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
  if (!(load_level_flags & 0x4000000) && panels[1].phase == PANEL_OPEN && panels[1].visible)
    EACH_BUTTON (button, &panels[1])
      if (button->id >= 38 && button->id <= 40 && button->visible && button->alive) button->enabled = 1;
  housing_room_shown = population_capacity(&game_state.tribes[player_tribe]);
  people_shown = population_used(&game_state.tribes[player_tribe]);
}
