#include "../original.h"

// 004a6b20
/* Set up a flame: size, growth and light */

void create_scenery_fire(T_object *object)

{
  byte *pbVar1;
  uint uVar2;
  T_creation_args *pcVar3;
  uint uVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  undefined2 uStack_8;
  T_object *local_4;

  local_4 = (T_object *)0x10;
  iVar5 = 1;
  iVar7 = 0;
  iVar6 = 1;
  pcVar3 = (T_creation_args *)0x0;
  if ((object->flags2 & 0x400) != 0) {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar3 = creation_args_top;
  }
  if (pcVar3 != (T_creation_args *)0x0) {
    iVar5 = *(int *)pcVar3;
    iVar6 = *(int *)&pcVar3->field_0x4;
    local_4 = pcVar3->unit_ptr;
    iVar7 = *(int *)&pcVar3->field_0xc;
  }
  object->tribe = -1;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 3;
    init_object_state(object);
  }
  if (iVar6 != 0) {
    object->x = (object->x & 0xfe00) + 0x100;
    object->y = (object->y & 0xfe00) + 0x100;
  }
  insert_object_in_cell(object,&object->x);
  refresh_scenery_flags
            (CONCAT22(uStack_8,CONCAT11((char)(object->y >> 8),(char)(object->x >> 8))) & 0xfffffefe
            );
  set_scenery_model(object,(byte)unit_type_array_scenery[object->model].draw_type,
                    unit_type_array_scenery[object->model].model);
  if (iVar5 != 0) {
    add_terrain_light(object,3,4,0);
  }
  *(undefined4 *)&object->field_0x68 = 1;
  iVar5 = (int)local_4 * objs0_mem[(short)object->sprite].scale;
  *(uint *)&object->field_0x7e = objs0_mem[(short)object->sprite].scale;
  iVar5 = iVar5 + (iVar5 >> 0x1f & 0xfU);
  pbVar1 = (byte *)((int)&object->render_flags + 1);
  *pbVar1 = *pbVar1 | 2;
  iVar6 = iVar5 >> 4;
  *(int *)&object->field_0x7e = iVar6;
  *(short *)&object->field_0x82 = (short)(CONCAT44(iVar5 >> 0x1f,iVar6) / 10);
  uVar4 = cosmetic_random * 0x24a1 + 0x24df;
  uVar2 = uVar4 >> 0xd;
  cosmetic_random = uVar2 | uVar4 * 0x80000;
  object->frame = (byte)uVar2 & 7;
  if (iVar7 != 0) {
    object->field_0x90 = object->field_0x90 | 0x10;
  }
  return;
}
