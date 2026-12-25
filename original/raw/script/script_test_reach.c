#include "../original.h"

// 00491db0
/* Test whether a target can be reached; may keep it for the next attack */

void script_test_reach(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  undefined2 uVar2;
  uint uVar3;
  undefined4 uVar4;
  ushort *puVar5;
  ushort *puVar6;
  T_tribe *tribe;
  T_building *object;
  ushort local_1e;
  undefined2 uStack_1c;
  undefined2 uStack_1a;
  uint local_18;
  uint local_14;
  int local_10;
  undefined4 local_c;
  uint local_8;
  T_script_field *local_4;

  uStack_1c = 0;
  uStack_1a = 0;
  puVar6 = param_2->code_position;
  param_2->code_position = puVar6 + 1;
  uVar1 = puVar6[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar3 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
    tribe = game_state.tribes + uVar3;
  }
  else {
    tribe = (T_tribe *)((uint)uVar1 * 0xc65 + 0x53b0b2);
  }
  puVar6 = param_2->code_position;
  puVar5 = puVar6 + 1;
  param_2->code_position = puVar5;
  uVar1 = *puVar5;
  if (uVar1 == 0x42e) {
    local_10 = 0;
  }
  else if (uVar1 == 0x42f) {
    local_10 = 1;
  }
  else if (uVar1 == 0x430) {
    local_10 = 2;
  }
  puVar6 = puVar6 + 2;
  param_2->code_position = puVar6;
  local_8 = script_read_value(param_1,param_2,&param_2->field_base[*puVar6].kind);
  puVar6 = param_2->code_position;
  param_2->code_position = puVar6 + 1;
  local_14 = script_read_value(param_1,param_2,&param_2->field_base[puVar6[1]].kind);
  puVar6 = param_2->code_position;
  param_2->code_position = puVar6 + 1;
  uVar1 = puVar6[1];
  object = (T_building *)0x0;
  param_2->code_position = puVar6 + 2;
  local_4 = param_2->field_base + uVar1;
  local_18 = 0;
  if (local_10 == 1) {
    if (local_8 != 0x4c7) {
      object = find_building_of_model(tribe,local_8);
    }
    if ((object == (T_building *)0x0) &&
       (object = (T_building *)random_building_of(tribe), object == (T_building *)0x0)) {
      object = (T_building *)random_person_of(tribe);
joined_r0x00491f43:
      if (object == (T_building *)0x0) {
        uStack_1c = 0xffff;
        uStack_1a = 0xffff;
        goto LAB_00491f7c;
      }
    }
  }
  else if (local_10 == 2) {
    object = (T_building *)tribe_get_shaman(tribe);
    if ((object == (T_building *)0x0) &&
       (object = (T_building *)random_building_of(tribe), object == (T_building *)0x0)) {
      object = (T_building *)random_person_of(tribe);
      goto joined_r0x00491f43;
    }
  }
  else {
LAB_00491f7c:
    if (object == (T_building *)0x0) {
      local_1e = level_header.markers[local_8];
      goto LAB_00491fe2;
    }
  }
  if (object->class == 2) {
    building_inside_point(object,(short *)&local_c);
  }
  else {
    PART(local_c,0,2) = object->x;
    PART(local_c,2,2) = object->y;
  }
  PART(local_18,0,2) = CONCAT11((char)((uint)local_c >> 0x18),(char)((uint)local_c >> 8)) & 0xfefe;
  local_1e = (ushort)local_18;
  local_18 = (uint)object->id;
LAB_00491fe2:
  param_1->tested_target_cell = 0;
  param_1->use_tested_target = 0;
  param_1->tested_target = 0;
  if ((CONCAT22(uStack_1a,uStack_1c) != -1) && (local_14 != 0)) {
    param_1->use_tested_target = 1;
    param_1->tested_target_cell = local_1e;
    param_1->tested_target = (ushort)local_18;
  }
  uVar2 = computer_base_cell(param_1);
  local_14 = CONCAT22(PART(local_14,2,2),uVar2);
  find_standable_cell(&local_1e);
  if (CONCAT22(uStack_1a,uStack_1c) != -1) {
    uVar4 = can_reach_target(param_1,local_14,CONCAT22(uStack_1c,local_1e));
    uStack_1c = (undefined2)uVar4;
    uStack_1a = (undefined2)((uint)uVar4 >> 0x10);
  }
  if (CONCAT22(uStack_1a,uStack_1c) != 1) {
    param_1->use_tested_target = 0;
  }
  param_2->variables[local_4->value] = CONCAT22(uStack_1a,uStack_1c);
  return;
}
