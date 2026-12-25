#include "../original.h"

// 004e5fd0
/* Script: start an attack. Writes a result code to a script variable */

undefined4
request_attack(T_tribe *param_1,T_tribe *param_2,uint param_3,int param_4,uint param_5,uint param_6,
              undefined1 param_7,undefined1 param_8,undefined1 param_9,undefined1 param_10,
              undefined1 param_11,int param_12,undefined1 param_13,undefined1 param_14)

{
  int iVar1;
  undefined2 *puVar2;
  T_building *object;
  undefined1 *puVar3;
  byte *pbVar4;
  uint local_8;
  undefined4 local_4;

  object = (T_building *)0x0;
  iVar1 = can_start_task(param_1,0x14,0);
  if (iVar1 == 0) {
    set_attack_result(param_1,(uint)param_1->attack_result_variable,1);
    return 0;
  }
  iVar1 = find_free_task(param_1);
  if (iVar1 == -1) {
    set_attack_result(param_1,(uint)param_1->attack_result_variable,2);
    return 0;
  }
  if (param_1->use_tested_target == 0) {
    local_8 = 0;
    if (param_4 == 1) {
      if (param_5 != 0x4c7) {
        object = find_building_of_model(param_2,param_5);
      }
      if (((object == (T_building *)0x0) &&
          (object = (T_building *)random_building_of(param_2), object == (T_building *)0x0)) &&
         (object = (T_building *)random_person_of(param_2), object == (T_building *)0x0)) {
        set_attack_result(param_1,(uint)param_1->attack_result_variable,3);
        return 0;
      }
    }
    else {
      if (param_4 != 2) {
        puVar2 = (undefined2 *)&param_1->tasks[iVar1].field_0x10;
        puVar3 = &param_1->tasks[iVar1 + -1].field_0x1c;
        *puVar2 = level_header.markers[param_5];
        goto LAB_004e61b0;
      }
      object = (T_building *)tribe_get_shaman(param_2);
      if (((object == (T_building *)0x0) &&
          (object = (T_building *)random_building_of(param_2), object == (T_building *)0x0)) &&
         (object = (T_building *)random_person_of(param_2), object == (T_building *)0x0)) {
        set_attack_result(param_1,(uint)param_1->attack_result_variable,3);
        return 0;
      }
    }
    if (object->class == 2) {
      building_inside_point(object,(short *)&local_4);
    }
    else {
      PART(local_4,0,2) = object->x;
      PART(local_4,2,2) = object->y;
    }
    PART(local_8,0,2) = CONCAT11((char)((uint)local_4 >> 0x18),(char)((uint)local_4 >> 8)) & 0xfefe;
    puVar2 = (undefined2 *)&param_1->tasks[iVar1].field_0x10;
    puVar3 = &param_1->tasks[iVar1 + -1].field_0x1c;
    *puVar2 = (ushort)local_8;
    local_8 = (uint)object->id;
  }
  else {
    local_8 = (uint)param_1->tested_target;
    puVar2 = (undefined2 *)&param_1->tasks[iVar1].field_0x10;
    puVar3 = &param_1->tasks[iVar1 + -1].field_0x1c;
    *puVar2 = param_1->tested_target_cell;
    param_1->use_tested_target = 0;
  }
LAB_004e61b0:
  *(undefined2 *)(puVar3 + 0x50) = *puVar2;
  set_task(param_1,iVar1,0x14,local_8,param_3,param_6,0);
  puVar3[0x7e] = game_state.computer_attributes[param_1->index][0xb];
  puVar3[0x7f] = game_state.computer_attributes[param_1->index][0xc];
  puVar3[0x80] = game_state.computer_attributes[param_1->index][0xd];
  puVar3[0x81] = game_state.computer_attributes[param_1->index][0x10];
  puVar3[0x82] = game_state.computer_attributes[param_1->index][0x11];
  puVar3[0x83] = game_state.computer_attributes[param_1->index][0x13];
  puVar3[0x58] = (undefined1)param_4;
  puVar3[0x59] = (undefined1)param_5;
  puVar3[0x54] = param_2->index;
  puVar3[0x55] = param_7;
  puVar3[0x56] = param_8;
  puVar3[0x57] = param_9;
  puVar3[0x5c] = param_10;
  if (((param_4 == 2) && (object->class == 1)) &&
     ((object->model == 7 && (*(short *)&object_by_id[local_8]->field_0x9f != 0)))) {
    puVar3[0x5c] = 1;
  }
  if (puVar3[0x5c] == '\x01') {
    puVar3[0x5f] = 1;
  }
  else if (puVar3[0x5c] == '\x02') {
    puVar3[0x5f] = 3;
  }
  puVar3[0x5d] = param_11;
  puVar3[0x61] = game_state.computer_attributes[param_1->index][0x1c];
  puVar3[0x62] = game_state.computer_attributes[param_1->index][0x1d];
  puVar3[99] = game_state.computer_attributes[param_1->index][0x22];
  puVar3[100] = 0;
  puVar3[0x65] = param_13;
  puVar3[0x66] = param_14;
  puVar3[0x60] = game_state.computer_attributes[param_1->index][0x1a];
  game_state.computer_attributes[param_1->index][0x1a] = 0;
  if (param_12 == -1) {
    *(undefined2 *)(puVar3 + 0x44) = 0xffff;
  }
  else {
    *(ushort *)(puVar3 + 0x44) = level_header.markers[param_12];
  }
  *(ushort *)(puVar3 + 0x4e) = param_1->attack_result_variable;
  set_attack_result(param_1,(uint)param_1->attack_result_variable,0);
  if (game_state.computer_attributes[param_1->index][0x16] == 0) {
    puVar3[0x67] = puVar3[0x67] & 0xfe;
  }
  else {
    puVar3[0x67] = puVar3[0x67] | 1;
  }
  pbVar4 = puVar3 + 0x67;
  game_state.computer_attributes[param_1->index][0x16] = 0;
  if (game_state.computer_attributes[param_1->index][0x2a] == 0) {
    *pbVar4 = *pbVar4 & 0xfd;
  }
  else {
    *pbVar4 = *pbVar4 | 2;
  }
  game_state.computer_attributes[param_1->index][0x2a] = 0;
  return 1;
}
