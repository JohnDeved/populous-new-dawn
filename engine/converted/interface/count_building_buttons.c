#include "../original.h"

// 0042bea0
/* Count the entries before the last one of the building menu */

void count_building_buttons(void)

{
  uint8_t *flags;

  PART(preview_menu_entry,1,1) = 0;
  for (flags = build_menu_models + 16; (*flags & 1) == 0; flags = flags + 18) {
    PART(preview_menu_entry,1,1) = PART(preview_menu_entry,1,1) + 1;
  }
  return;
}
