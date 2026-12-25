#include "../original.h"

// 004a66c0
/* Set model or sprite and draw flags of scenery */

void set_scenery_model(T_object *object,byte param_2,ushort param_3)

{
  ushort *puVar1;
  byte *pbVar2;
  byte bVar3;
  byte bVar4;

  bVar4 = 0xff;
  bVar3 = object->model;
  switch(bVar3) {
  case 9:
    bVar4 = objs0_mem[(short)param_3].morph_index;
    break;
  default:
    break;
  case 0xe:
    param_3 = 0x1a;
    break;
  case 0x12:
  case 0x13:
    param_3 = (ushort)(byte)object->field_0x8f;
  }
  set_object_model(&object->sprite,param_2,param_3);
  if ((unit_type_array_scenery[bVar3].flags & 0x4000) != 0) {
    object->palette = 0;
  }
  puVar1 = &object->render_flags;
  if ((unit_type_array_scenery[bVar3].flags & 0x8000) == 0) {
    *puVar1 = *puVar1 & 0xff7f;
  }
  else {
    *(byte *)puVar1 = (byte)*puVar1 | 0x80;
  }
  if ((unit_type_array_scenery[bVar3].flags & 0x1000) != 0) {
    pbVar2 = (byte *)((int)&object->render_flags + 1);
    *pbVar2 = *pbVar2 | 0x80;
  }
  if ((unit_type_array_scenery[bVar3].flags & 0x2000) != 0) {
    object->sprite =
         (((short)object->x >> 6) + ((short)object->y >> 6) & 3U) +
         unit_type_array_scenery[object->model].model;
  }
  if ((unit_type_array_scenery[bVar3].flags & 5) != 0) {
    pbVar2 = (byte *)((int)&object->render_flags + 1);
    *pbVar2 = *pbVar2 | 2;
  }
  if (-1 < (char)bVar4) {
    object->morph = bVar4;
  }
  return;
}
