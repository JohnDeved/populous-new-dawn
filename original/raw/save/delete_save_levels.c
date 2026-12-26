#include "../original.h"

// 00427190
/* Delete the level files (00 to 29 and 99) that belong to a saved game */

void delete_save_levels(uint slot)

{
  int level;
  char folder[272];
  char path[272];

  get_global_file_path(folder,&DAT_005999ec,0);
  for (level = 0; level < 0x1f; level = level + 1) {
    if (level == 0x1e) {
      level = 99;
    }
    _sprintf(path,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,slot,&DAT_0059c1b0,level);
    if (get_file_attrs(path) != 0) {
      delete_file(path);
    }
  }
}
