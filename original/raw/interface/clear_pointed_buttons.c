#include "panels.h"

// 0049d040
/* No tribe icon, building or spell is under the pointer */
void clear_pointed_buttons(void)
{
  pointed_tribe = -1;
  pointed_building = 0;
  pointed_spell = 0;
}
