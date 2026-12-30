#include "../original.h"

// 004b9150
/* Remove the building preview from the ground */

void clear_placement_preview(void)

{
  if ((preview_cell & 0x10000) != 0) {
    apply_plan_to_ground
              (preview_cell,
               CONCAT22((short)((uint)((char)preview_menu_entry * 2) >> 0x10),
                        *(undefined2 *)(build_menu_models + (char)preview_menu_entry * 0x12)),
               preview_turn,0,1);
  }
  return;
}
