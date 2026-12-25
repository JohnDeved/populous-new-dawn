#include "../original.h"

// 004f3f20
/* A defence task runs within 5 cells of an object */

undefined4 is_intruder_answered(int param_1,T_object *object)

{
  ushort uVar1;
  ushort uVar2;
  int iVar3;
  byte *pbVar4;
  int iVar5;
  undefined2 unaff_retaddr;

  uVar1 = object->x;
  uVar2 = object->y;
  iVar5 = 0;
  pbVar4 = (byte *)(param_1 + 0x74);
  do {
    if (((*pbVar4 & 1) != 0) && (pbVar4[0x11] == 8)) {
      iVar3 = cell_distance_squared
                        (CONCAT22(unaff_retaddr,CONCAT11((char)(uVar2 >> 8),(char)(uVar1 >> 8))) &
                         0xfffffefe,*(undefined2 *)(pbVar4 + -0x2e));
      if (iVar3 < 0x1a) {
        return 1;
      }
    }
    pbVar4 = pbVar4 + 0x52;
    iVar5 = iVar5 + 1;
  } while (iVar5 < 10);
  return 0;
}
