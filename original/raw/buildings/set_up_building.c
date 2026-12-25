#include "../original.h"

// 00403610
/* Common setup of a new building: look, anchor, state, ground and hut annex */

void set_up_building(T_building *object)

{
  ushort *pos;
  byte bVar1;
  uint uVar2;
  uint uVar3;
  T_object *poVar4;
  int iVar5;
  T_creation_args *pcVar6;

  iVar5 = 0;
  choose_building_model(object);
  object->anchor_y = object->y;
  pos = &object->x;
  object->anchor_x = *pos;
  object->anchor_x = *pos & 0xfe00;
  object->anchor_y = object->y & 0xfe00;
  insert_object_in_cell((T_object *)object,pos);
  uVar2 = object->flags2;
  object->flags2 = uVar2 | 0x8000000;
  object->flags2 = uVar2 | 0x8000040;
  pcVar6 = (T_creation_args *)0x0;
  if ((uVar2 & 0x400) != 0) {
    object->flags2 = uVar2 & 0xfffffbff | 0x8000040;
    creation_args_top = creation_args_top + -1;
    pcVar6 = creation_args_top;
  }
  if (pcVar6 == (T_creation_args *)0x0) {
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state((T_object *)object);
    }
  }
  else {
    object->angle = (short)*(undefined4 *)pcVar6 << 9;
    object->plan = (ushort)*(undefined4 *)&pcVar6->field_0x4;
    if (-1 < *(int *)&pcVar6->field_0xc) {
      object->finished_model = (short)*(int *)&pcVar6->field_0xc;
    }
    bVar1 = *(byte *)&pcVar6->unit_ptr;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar1;
      init_object_state((T_object *)object);
    }
    end_site_smoke((T_person *)object);
    object->flags2 = object->flags2 & 0xf7ffffff;
    building_model_position(object);
    register_building_footprint(object,'\x01');
    if (object->model != 10) {
      level_building_ground(object);
    }
    iVar5 = *(int *)&pcVar6->field_0x10;
  }
  object->damage = 0;
  if ((unit_type_array_building[object->model].flags & 0x8000) != 0) {
    object->flags3 = object->flags3 | 0x80;
  }
  if (iVar5 == 0) {
    if (unit_type_array_building[object->model].annex_allowed != 0) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      uVar2 = uVar3 >> 0xd;
      game_state.random = uVar2 | uVar3 * 0x80000;
      if (9 < ((byte)uVar2 & 0xf)) {
        *(undefined4 *)creation_args_top = 0xffffffff;
        *(undefined4 *)&creation_args_top->field_0x4 = 0xffffffff;
        creation_args_top->unit_ptr = (T_object *)object;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        poVar4 = create_object(6,9,object->tribe,(T_position *)pos);
        if ((poVar4 != (T_object *)0x0) &&
           (*(ushort *)&poVar4->field_0x94 = object->id, poVar4 != (T_object *)0x0)) {
          object->annex = poVar4->id;
          return;
        }
      }
    }
  }
  else {
    object->annex = (ushort)iVar5;
  }
  return;
}
