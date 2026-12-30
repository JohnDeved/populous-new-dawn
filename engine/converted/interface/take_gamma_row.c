#include "menus.h"

// 004c4dd0
/* Row of the options: change the brightness */
void take_gamma_row(T_menu_item *row)
{
  int value = row->position / 150 + 76;
  gamma = value < 0 ? 0 : value > 512 ? 512 : value;
}
