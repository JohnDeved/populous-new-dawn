#include "../original.h"

// 004faaf0
/* Set up a reward from its creation values, with picture, above its site or building socket */

void init_reward(T_object *object)

{
  char cVar1;
  T_building *building;
  undefined1 uVar2;
  ushort uVar3;
  short sVar4;
  uint uVar5;
  int iVar6;
  undefined1 uVar7;
  undefined1 uVar8;
  undefined4 uVar9;
  T_creation_args *pcVar10;
  undefined4 local_14;
  T_position local_10;
  T_position local_8;

  uVar2 = 0xb;
  uVar8 = 0;
  uVar9 = 3;
  uVar7 = 3;
  if ((object->flags2 & 0x400) == 0) {
    pcVar10 = (T_creation_args *)0x0;
  }
  else {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar10 = creation_args_top;
  }
  if (pcVar10 != (T_creation_args *)0x0) {
    uVar2 = (undefined1)*(undefined4 *)pcVar10;
    uVar9 = *(undefined4 *)&pcVar10->field_0x4;
    uVar7 = SUB41(pcVar10->unit_ptr,0);
    uVar8 = (undefined1)*(undefined4 *)&pcVar10->field_0xc;
  }
  if (pcVar10 != (T_creation_args *)0x0 || (object->flags3 & 4) == 0) {
    object->field_0x7c = uVar2;
    *(undefined4 *)&object->field_0x74 = uVar9;
    object->field_0x80 = uVar7;
    object->field_0x7d = uVar8;
  }
  object->tribe = -1;
  object->substate = 0;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 4;
    init_object_state(object);
  }
  sVar4 = 800;
  insert_object_in_cell(object,&object->x);
  PART(local_14,0,2) = object->x;
  PART(local_14,2,2) = object->y;
  local_10.x = CONCAT11((char)(PART(local_14,2,2) >> 8),(char)((ushort)local_14 >> 8));
  uVar5 = (local_10.x & 0xfe) * 2 | local_10.x & 0xfe00;
  uVar3 = (&game_state.cells[0].building)[uVar5 * 2] & 0x3ff;
  if (uVar3 != 0) {
    building = (T_building *)object_by_id[uVar3];
    if (((*(byte *)((int)&game_state.cells[0].flags + uVar5 * 4 + 1) & 2) == 0) ||
       (building->model != 0x12)) {
      if (building->class == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,(short *)&local_14);
      }
    }
    else {
      sVar4 = building_socket_point(building,'\x01',&local_10);
      local_14 = CONCAT22(local_10.y,local_10.x);
    }
  }
  local_8.height = 0;
  local_8.x = (ushort)local_14;
  local_8.y = PART(local_14,2,2);
  move_object(object,&local_8);
  iVar6 = calc_point_height(object->x,object->y);
  object->height = (short)iVar6;
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = object->height + sVar4;
  uVar5 = 0xffffffff;
  cVar1 = object->field_0x7c;
  if (cVar1 == '\x02') {
    uVar5 = (uint)*(ushort *)&unit_type_array_building[*(int *)&object->field_0x74].field_0xa;
  }
  else if (cVar1 == '\x06') {
    uVar5 = 0x420;
  }
  else if (cVar1 == '\v') {
    uVar5 = (uint)spell_table[*(int *)&object->field_0x74].reward_sprite;
  }
  if (-1 < (int)uVar5) {
    set_object_model(&object->sprite,0,(ushort)uVar5);
  }
  uVar3 = object->render_flags;
  object->render_flags = uVar3 | 0x8000;
  object->render_flags = uVar3 | 0x8080;
  return;
}
