#include "../original.h"

// 004f87f0
/* Map square with most wild people, then the average cell of its people */

undefined4 find_convert_area(undefined4 param_1,undefined2 *param_2,int param_3,int param_4)

{
  undefined2 uVar1;
  T_object *poVar2;
  uint uVar3;
  int iVar4;
  byte *pbVar5;
  int iVar6;
  undefined2 local_12;
  int local_10;
  uint local_c;
  int local_8;
  int local_4;

  local_4 = -1;
  iVar4 = 100000;
  iVar6 = 0;
  pbVar5 = game_state.wild_people_by_area;
  uVar1 = *param_2;
  local_c = 0;
  do {
    if ((*pbVar5 != 0) && ((int)local_c <= (int)(uint)*pbVar5)) {
      map_square_position(iVar6,&local_10,&local_8);
      PART(local_12,0,1) = (byte)uVar1;
      uVar3 = (uint)(byte)((char)local_10 * ' ' + 0x10);
      local_10 = (byte)local_12 - uVar3;
      if (local_10 < 0) {
        local_10 = uVar3 - (byte)local_12;
      }
      if (0x80 < local_10) {
        local_10 = 0x100 - local_10;
      }
      PART(local_12,1,1) = (byte)((ushort)uVar1 >> 8);
      uVar3 = (uint)(byte)((char)local_8 * ' ' + 0x10);
      local_8 = PART(local_12,1,1) - uVar3;
      if (local_8 < 0) {
        local_8 = uVar3 - PART(local_12,1,1);
      }
      if (0x80 < local_8) {
        local_8 = 0x100 - local_8;
      }
      local_10 = isqrt(local_8 * local_8 + local_10 * local_10);
      if ((param_3 <= local_10) && (local_10 <= param_4)) {
        uVar3 = (uint)*pbVar5;
        if (((int)local_c < (int)uVar3) || ((local_c == uVar3 && (local_10 < iVar4)))) {
          iVar4 = local_10;
          local_c = uVar3;
          local_4 = iVar6;
        }
      }
    }
    iVar6 = iVar6 + 1;
    pbVar5 = pbVar5 + 1;
  } while (iVar6 < 0x40);
  if (local_c == 0) {
    return 0;
  }
  iVar4 = 0;
  local_10 = 0;
  local_8 = 0;
  for (poVar2 = wild_people; poVar2 != (T_object *)0x0; poVar2 = poVar2->next_in_list) {
    if ((int)(short)(poVar2->x >> 0xd) + (int)(short)(poVar2->y >> 10 & 0x38) == local_4) {
      iVar4 = iVar4 + 1;
      PART(local_c,0,2) = CONCAT11((char)(poVar2->y >> 8),(char)(poVar2->x >> 8)) & 0xfefe;
      local_10 = local_10 + (uint)(byte)(ushort)local_c;
      PART(local_12,1,1) = (byte)((ushort)local_c >> 8);
      local_8 = local_8 + (uint)PART(local_12,1,1);
    }
  }
  if (iVar4 != 0) {
    local_12 = CONCAT11((char)(local_8 / iVar4),(char)(local_10 / iVar4));
    *param_2 = local_12;
    return 1;
  }
  return 0;
}
