#include "../original.h"

// 004f5770
/* Free cell at or near a point where no own Preacher preaches; keeps a list so that no cell is
   given twice in one visit */

undefined4 pick_sermon_cell(T_tribe *param_1,ushort *param_2,uint *param_3)

{
  ushort uVar1;
  char cVar2;
  int iVar3;
  int iVar4;
  uint *puVar5;
  int iVar6;
  undefined2 local_e;
  ushort uStack_a;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  uVar1 = *param_2;
  local_e = uVar1 & 0xfefe;
  local_8 = ((uVar1 & 0xfe) + 1) * 0x100;
  uStack_6 = ((local_e >> 8) + 1) * 0x100;
  iVar3 = calc_point_height(local_8,uStack_6);
  local_4 = (undefined2)iVar3;
  cVar2 = standing_collision(&local_8,'\0');
  if ((cVar2 == '\0') && (iVar3 = has_sermon_at(param_1,uVar1,0), iVar3 == 0)) {
    iVar3 = 0;
    puVar5 = param_3;
    while (*puVar5 != (uint)uVar1) {
      puVar5 = puVar5 + 1;
      iVar3 = iVar3 + 1;
      if (9 < iVar3) {
        iVar3 = 0;
        puVar5 = param_3;
        do {
          if (*puVar5 == 0xffffffff) {
            param_3[iVar3] = (uint)uVar1;
            return 1;
          }
          puVar5 = puVar5 + 1;
          iVar3 = iVar3 + 1;
        } while (iVar3 < 10);
        return 1;
      }
    }
  }
  iVar6 = 0;
  iVar3 = 0;
  do {
    uStack_a = spiral_cell(CONCAT22(uStack_a,uVar1),iVar3,0);
    PART(local_e,1,1) = (byte)(uStack_a >> 8) & 0xfe;
    local_8 = ((uStack_a & 0xfe) + 1) * 0x100;
    uStack_6 = (PART(local_e,1,1) + 1) * 0x100;
    iVar4 = calc_point_height(local_8,uStack_6);
    local_4 = (undefined2)iVar4;
    cVar2 = standing_collision(&local_8,'\0');
    if ((cVar2 == '\0') && (iVar4 = has_sermon_at(param_1,uStack_a,0), iVar4 == 0)) {
      iVar4 = 0;
      puVar5 = param_3;
      while (*puVar5 != (uint)uStack_a) {
        puVar5 = puVar5 + 1;
        iVar4 = iVar4 + 1;
        if (9 < iVar4) {
          *param_2 = uStack_a;
          iVar3 = 0;
          puVar5 = param_3;
          do {
            if (*puVar5 == 0xffffffff) {
              param_3[iVar3] = (uint)uStack_a;
              return 1;
            }
            puVar5 = puVar5 + 1;
            iVar3 = iVar3 + 1;
          } while (iVar3 < 10);
          return 1;
        }
      }
    }
    iVar6 = iVar6 + 1;
    iVar3 = iVar3 + 1;
  } while (iVar6 < 0x18);
  return 0;
}
