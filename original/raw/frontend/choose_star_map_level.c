#include "../original.h"

// 00412f00
/* The star map begins at the body of a mission, if it has one */

void choose_star_map_level(int mission)

{
  int i;

  for (i = 0; i < (int)pls_num; i = i + 1) {
    if (*(int *)(pls_entries_1 + 0x28 + i * 0x34) == mission) {
      pls_num_2 = i;
      return;
    }
  }
}
