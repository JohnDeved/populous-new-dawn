#include "../original.h"

// 004b9fc0
/* Point outside the door of a plan */

void building_plan_outside_point(int param_1,short *param_2)

{
  byte bVar1;
  T_shape_entry *psVar2;
  char cVar3;
  int iVar4;
  ushort uVar5;
  short sVar6;
  int iVar7;
  undefined2 local_e;
  undefined4 local_c;
  short place_8[4];

  psVar2 = shapes;
  if (*(char *)(param_1 + 0x9e) != '\n') {
    bVar1 = *(byte *)(param_1 + 0x9b);
    place_8[0] = *(ushort *)(param_1 + 0x68) & 0xfffe;
    uVar5 = place_8[0];
    PART(place_8[0],1,1) = (byte)(place_8[0] >> 8) & 0xfe;
    *param_2 = uVar5 * 0x100;
    param_2[1] = (ushort)PART(place_8[0],1,1) * 0x100;
    *param_2 = psVar2[bVar1].outside_x * 0x40 + uVar5 * 0x100;
    param_2[1] = psVar2[bVar1].outside_y * 0x40 + (ushort)PART(place_8[0],1,1) * 0x100;
    return;
  }
  local_c = *(ushort *)(param_1 + 0x68) & 0xfffffefe;
  iVar7 = 0;
  *param_2 = (ushort)(byte)local_c << 8;
  param_2[1] = (ushort)PART(local_c,1,1) << 8;
  do {
    iVar4 = (uint)*(byte *)(param_1 + 0x9b) + iVar7;
    uVar5 = shapes[iVar4].outside_x * 0x40 + *param_2;
    sVar6 = shapes[iVar4].outside_y * 0x40 + param_2[1];
    local_e = CONCAT11((char)((ushort)sVar6 >> 8),(char)(uVar5 >> 8));
    if (((&game_state.cells[0].building)[((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2] & 0x3ff) ==
        0) {
      place_8[0] = uVar5;
      place_8[1] = sVar6;
      cVar3 = standing_collision(place_8,'\0');
      if (cVar3 == '\0') {
        local_c = CONCAT22(sVar6,uVar5);
        *(uint *)param_2 = local_c;
        return;
      }
    }
    iVar7 = iVar7 + 1;
  } while (iVar7 < 4);
  return;
}
