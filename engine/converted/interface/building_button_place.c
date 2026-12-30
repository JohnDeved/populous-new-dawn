#include "panels.h"

// 0044bc10
/* Screen rectangle of a button by its id, for example of a building */
int32_t *building_button_place(int32_t *place, int id)
{
  for (int i = 1; i < open_panel_end; i++)
    EACH_BUTTON (button, &panels[open_panels[i].panel])
      if (button->draw && button->alive && button->id == id) {
        button_place(place, button);
        return place;
      }
  place[0] = place[1] = place[2] = place[3] = 0;
  return place;
}
