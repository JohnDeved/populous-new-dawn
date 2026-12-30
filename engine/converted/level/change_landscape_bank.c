#include "../original.h"

// 0042a500
/* Switch to another landscape bank and reload its files, if it differs from the current one */

void change_landscape_bank(int param_1)

{
  if ((char)landscape_bank != param_1) {
    landscape_bank = (byte)param_1;
    game_state.landscape_bank = landscape_bank;
    set_landscape_file_names(param_1);
    if ((landscape_mode == 2) || (landscape_mode == 3)) {
      load_landscape_colors();
      if (landscape_bank == 0x36) {
        load_topmap_landscape();
      }
      else {
        load_tiled_landscape();
      }
      if (DAT_0089c6f3 != '\0') {
        level_flags_1 = level_flags_1 | 1;
      }
      d3d_palette_chanage();
      return;
    }
  }
  return;
}
