#include "../original.h"

// 004ee700
/* Set picture and draw type; keeps frame_time when it fits the new draw type */

void set_object_model(void *obj,byte obj_related_index,ushort obj_index)

{
  sbyte sVar1;
  ushort uVar2;
  uint uVar3;

  uVar3 = (uint)obj_related_index;
  *(ushort *)obj = obj_index;
  *(byte *)((int)obj + 7) = obj_related_index;
  *(undefined1 *)((int)obj + 8) = 0;
  uVar2 = draw_types[uVar3].render_flags;
  *(ushort *)((int)obj + 2) = uVar2;
  sVar1 = draw_types[uVar3].palette;
  *(ushort *)((int)obj + 2) = uVar2 | 0x100;
  *(sbyte *)((int)obj + 9) = sVar1;
  if (draw_types[uVar3].frame_count * 4 <= (int)(uint)*(ushort *)((int)obj + 4)) {
    *(undefined2 *)((int)obj + 4) = 0;
  }
  if (draw_types[uVar3].restart != 0) {
    *(undefined2 *)((int)obj + 4) = 0;
  }
  return;
}
