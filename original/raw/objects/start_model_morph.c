#include "../original.h"

// 004f14b0
/* Give an object a morphing model and start a one-off morph between two key models */

void __cdecl
start_model_morph(T_object *object,int obj_index,ushort anim_index_1,ushort anim_index_2,byte scale)

{
  byte bVar1;
  ushort uVar2;

  object->sprite = (ushort)obj_index;
  bVar1 = objs0_mem[obj_index].morph_index;
  object->draw_type = 4;
  object->morph = bVar1;
  uVar2 = object->render_flags;
  object->render_flags = uVar2 | 8;
  object->render_flags = uVar2 & 0xfffd | 8;
  start_one_off_morph(object,anim_index_1,anim_index_2,scale);
  return;
}
