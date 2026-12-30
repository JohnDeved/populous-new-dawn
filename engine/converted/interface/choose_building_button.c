#include "../original.h"

// 0040aaa0
/* Left click on a building button: leave the current placement mode and choose that building */

void choose_building_button(byte param_1)

{
  char cVar1;
  uint uVar2;

  clear_placement_preview();
  uVar2 = 0;
  cVar1 = '\0';
  if (PART(build_menu_models,0,2) != 0) {
    while (cVar1 = (char)uVar2, *(ushort *)(build_menu_models + uVar2 * 0x12) != (ushort)param_1) {
      PART(preview_menu_entry,0,1) = cVar1 + 1;
      uVar2 = (uint)(byte)preview_menu_entry;
      if (*(short *)(build_menu_models + (uint)(byte)preview_menu_entry * 0x12) == 0) {
        return;
      }
    }
    PART(preview_menu_entry,0,1) = cVar1;
    set_pointer_tool(7,game_state.tribes + player_tribe);
  }
  PART(preview_menu_entry,0,1) = cVar1;
  return;
}
