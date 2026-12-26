#include "../original.h"

// 0042a570
/* Load help, level order and objective data */

byte load_hsp_spcdat_objective(void)

{
  char cVar1;

  set_landscape_file_names(landscape_bank);
  load_level_table();
  load_objective_table();
  cVar1 = load_game_sprites((int)(char)PART(vconfig_struct_0088f004,86,1),(int)(short)screen_width,
                            (int)(short)screen_height);
  if (cVar1 != '\0') {
    clear_panel_effects();
    return 1;
  }
  return 0;
}
