#include "panels.h"

// 004a13c0
/* Pick people in boats or balloons by class: one, five with Ctrl, all with Shift. Keys from 8 on
   are for balloons */
void click_passenger_button(T_button *button)
{
  if (draw_mode == 2) return;
  int vehicle = button->key > 7 ? 3 : 1;
  select_people_in_vehicles(shift_is_down() ? 4 : ctrl_is_down() ? 5 : 0, 0, vehicle, button->key % 8);
}
