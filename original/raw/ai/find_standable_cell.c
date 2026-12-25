#include "../original.h"

// 004f5d30
/* Replace a blocked cell by the nearest free one */

undefined4 find_standable_cell(ushort *param_1)

{
  char cVar1;
  ushort uVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  undefined4 local_e;
  byte bStack_9;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  uVar2 = *param_1;
  PART(local_e,2,1) = (byte)uVar2;
  PART(local_e,3,1) = (byte)(uVar2 >> 8);
  local_e = CONCAT13(PART(local_e,3,1),CONCAT12(PART(local_e,2,1),uVar2)) & 0xfefeffff;
  local_8 = (PART(local_e,2,1) + 1) * 0x100;
  uStack_6 = (PART(local_e,3,1) + 1) * 0x100;
  iVar3 = calc_point_height(local_8,uStack_6);
  local_4 = (undefined2)iVar3;
  cVar1 = standing_collision(&local_8,'\0');
  if (cVar1 == '\0') {
    return 1;
  }
  iVar5 = 0;
  iVar3 = 0;
  do {
    uVar2 = spiral_cell(local_e,iVar3,0);
    local_e = CONCAT22(uVar2,(undefined2)local_e);
    bStack_9 = (byte)(uVar2 >> 8) & 0xfe;
    local_8 = ((uVar2 & 0xfe) + 1) * 0x100;
    uStack_6 = (bStack_9 + 1) * 0x100;
    iVar4 = calc_point_height(local_8,uStack_6);
    local_4 = (undefined2)iVar4;
    cVar1 = standing_collision(&local_8,'\0');
    if (cVar1 == '\0') {
      *param_1 = uVar2;
      return 1;
    }
    iVar5 = iVar5 + 1;
    iVar3 = iVar3 + 1;
  } while (iVar5 < 0x18);
  return 0;
}
