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
  struct __attribute__((packed)) { undefined4 local_10; short local_c; } frame_10;
  struct __attribute__((packed)) { undefined4 local_8; short local_4; } frame_8;

  iVar6 = 0;
  PART(frame_10.local_10,0,2) = object->x;
  PART(frame_10.local_10,2,2) = object->y;
  frame_10.local_c = object->height;
  frame_8.local_8 = frame_10.local_10;
  frame_8.local_4 = frame_10.local_c;
  if (((object->field_0x92 & 4) == 0) && (object->speed != 0)) {
    iVar5 = 3;
    sVar4 = object->speed * 2;
    do {
      if (sVar4 != 0) {
        iVar2 = (uint)(object->heading & 0x7ff) * 4;
        frame_10.local_10 = CONCAT22(PART(frame_10.local_10,2,2) +
                            (short)((uint)(*(int *)(maybe_cos + iVar2) * (int)sVar4) >> 0x10),
                            (ushort)frame_10.local_10 +
                            (short)((uint)(*(int *)(maybe_sin + iVar2) * (int)sVar4) >> 0x10));
      }
      iVar2 = balloon_height(object,(ushort *)&frame_10.local_10);
      if (iVar6 < iVar2) {
        iVar6 = iVar2;
      }
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
  }
  else {
    iVar6 = balloon_height(object,(ushort *)&frame_8.local_8);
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
