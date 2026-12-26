#include "../original.h"

// 00404c50
/* Cell coordinates of an anchor point */

uint anchor_to_cell(undefined2 *param_1)

{
  uint uVar1;

  uVar1 = CONCAT31((int3)((uint)param_1 >> 8),(char)((ushort)param_1[1] >> 8)) & 0xffff00fe;
  return CONCAT22((short)(uVar1 >> 0x10),CONCAT11((char)uVar1,(char)((ushort)*param_1 >> 8))) &
         0xfffffffe;
}
