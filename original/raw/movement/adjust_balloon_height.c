#include "../original.h"

// 004e8f00
/* Move a balloon toward the height needed for the ground ahead */

void adjust_balloon_height(T_object *object)

{
  bool bVar1;
  int iVar2;
  short sVar3;
  short sVar4;
  int iVar5;
  int iVar6;
  undefined4 local_10;
  short local_c;
  undefined4 local_8;
  short local_4;

  iVar6 = 0;
  PART(local_10,0,2) = object->x;
  PART(local_10,2,2) = object->y;
  local_c = object->height;
  local_8 = local_10;
  local_4 = local_c;
  if (((object->field_0x92 & 4) == 0) && (object->speed != 0)) {
    iVar5 = 3;
    sVar4 = object->speed * 2;
    do {
      if (sVar4 != 0) {
        iVar2 = (uint)(object->heading & 0x7ff) * 4;
        local_10 = CONCAT22(PART(local_10,2,2) +
                            (short)((uint)(*(int *)(maybe_cos + iVar2) * (int)sVar4) >> 0x10),
                            (ushort)local_10 +
                            (short)((uint)(*(int *)(maybe_sin + iVar2) * (int)sVar4) >> 0x10));
      }
      iVar2 = balloon_height(object,(ushort *)&local_10);
      if (iVar6 < iVar2) {
        iVar6 = iVar2;
      }
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
  }
  else {
    iVar6 = balloon_height(object,(ushort *)&local_8);
  }
  sVar4 = object->height;
  if (iVar6 != sVar4) {
    iVar6 = iVar6 - sVar4;
    iVar5 = iVar6;
    if (iVar6 < 0) {
      iVar5 = -iVar6;
    }
    if (iVar6 < 1) {
      sVar3 = movement_types[object->physics].sink_limit;
    }
    else {
      sVar3 = movement_types[object->physics].climb_limit;
    }
    iVar2 = (int)sVar3;
    bVar1 = iVar5 <= iVar2;
    if (!bVar1) {
      iVar5 = iVar2;
    }
    sVar3 = (short)iVar5;
    if (iVar6 < 1) {
      sVar3 = -sVar3;
    }
    object->height = sVar4 + sVar3;
    if (bVar1) {
      *(uint *)&object->field_0x92 = *(uint *)&object->field_0x92 & 0xfffffffb;
      return;
    }
    *(uint *)&object->field_0x92 = *(uint *)&object->field_0x92 | 0x8000;
  }
  return;
}
