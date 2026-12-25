#include "../original.h"

// 004e9050
/* Make an object slide if it was pushed or its ground changed and is unwalkable */

undefined1 mark_person_airborne(T_object *object)

{
  byte bVar1;
  int iVar2;
  undefined1 uVar3;
  bool bVar4;

  uVar3 = 0;
  if ((object->flags2 & 0x2004) != 0) {
    bVar1 = object->physics;
    if ((movement_types[bVar1].field_0x18 & 8) == 0) {
      iVar2 = (uint)*(byte *)((int)&object->y + 1) * 0x100 + (uint)*(byte *)((int)&object->x + 1);
      bVar4 = (*(byte *)(game_state.walk_map_pointer + (iVar2 >> 3)) & '\x01' << ((byte)iVar2 & 7))
              == 0;
    }
    else {
      iVar2 = terrain_triangle_height_range(&object->x);
      bVar4 = *(short *)&movement_types[bVar1].field_0x10 < iVar2;
    }
    if (bVar4) {
      object->flags2 = object->flags2 | 0x80000;
      uVar3 = 1;
    }
  }
  return uVar3;
}
