#include "../original.h"

// 0044f980
/* Test whether a point is on land, using the shape mask on coast cells */

uint terrain_supports_person(ushort *param_1)

{
  uint uVar1;
  undefined2 local_2;

  local_2 = CONCAT11((char)(param_1[1] >> 8),(char)(*param_1 >> 8));
  uVar1 = (uint)((&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] &
                0xf);
  if ((terrain_categories[uVar1].kind & 1) != 0) {
    return 1;
  }
  if ((terrain_categories[uVar1].kind & 0x3c) != 0) {
    return (uint)*(byte *)(((int)(0xff - (uint)((param_1[1] & 0x1fe) >> 1)) >> 5) + 0x5aa32e +
                          uVar1 * 0xe) & 1 << (7 - ((byte)(*param_1 >> 6) & 7) & 0x1f);
  }
  return 0;
}
