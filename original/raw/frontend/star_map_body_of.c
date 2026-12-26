#include "../original.h"

// 00412930
/* Place of a mission among the bodies of the star map, 0 if it has none */

int star_map_body_of(int mission)

{
  int i;

  for (i = 0; i < (int)pls_num; i = i + 1) {
    if (*(int *)(pls_entries_1 + 0x28 + i * 0x34) == mission) {
      return i;
    }
  }
  return 0;
}
