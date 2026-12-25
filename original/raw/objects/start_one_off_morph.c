#include "../original.h"

// 0040cc30
/* Morph once from one key model to another in n steps (render flag 0x1000) */

void start_one_off_morph(T_object *object,ushort anim_index_1,ushort anim_index_2,byte scale)

{
  byte *pbVar1;

  *(ushort *)&object->field_0x74 = anim_index_1;
  *(undefined2 *)&object->field_0x72 = 0;
  pbVar1 = (byte *)((int)&object->render_flags + 1);
  *pbVar1 = *pbVar1 | 0x10;
  *(ushort *)&object->field_0x76 = anim_index_2;
  object->field_0x71 = scale;
  return;
}
