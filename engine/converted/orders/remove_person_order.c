#include "../original.h"

// 004364d0
/* Drop the order in one slot (-1 immediate) and free its record when unused */

void remove_person_order(T_person *person,char slot)

{
  byte *pbVar1;
  byte bVar2;
  sbyte sVar3;
  T_object *poVar4;
  T_person *ppVar5;
  ushort uVar6;
  short sVar7;
  int iVar8;
  uint uVar9;
  T_object *poVar10;
  uint uVar11;
  uint uVar12;

  if (slot < '\0') {
    uVar6 = person->immediate_order;
  }
  else {
    uVar6 = person->orders[slot];
  }
  uVar11 = (uint)uVar6;
  if (uVar11 != 0) {
    iVar8 = has_attack_reservation(person);
    if (iVar8 != 0) {
      poVar10 = (T_object *)0x0;
      if (((person->work_target != 0) &&
          (poVar4 = object_by_id[person->work_target], (poVar4->flags2 & 1) == 0)) &&
         (poVar4->class != 0)) {
        poVar10 = poVar4;
      }
      if (poVar10 != (T_object *)0x0) {
        release_attack_reservation(poVar10);
      }
    }
    bVar2 = game_state.orders[uVar11].command;
    if (bVar2 == 7) {
      pbVar1 = (byte *)((int)&person->assignment + 1);
      *pbVar1 = *pbVar1 | 0x80;
    }
    else if (bVar2 == 0x1e) {
      sVar3 = person->tribe;
      game_state.tribes[sVar3].shaman_guards_changed = 1;
      uVar6 = game_state.tribes[sVar3].shaman_guard_count - 1;
      game_state.tribes[sVar3].shaman_guard_count = uVar6;
      if ((short)uVar6 < 1) {
        game_state.tribes[sVar3].shaman_guard_count = 0;
        ppVar5 = game_state.tribes[sVar3].shaman;
        if ((ppVar5 != (T_person *)0x0) && (ppVar5->speed != 0)) {
          uVar12 = (int)movement_types[ppVar5->physics].speed >> 2;
          if (uVar12 == 0) {
            uVar12 = 1;
          }
          uVar9 = game_state.random * 0x24a1 + 0x24df;
          game_state.random = uVar9 >> 0xd | uVar9 * 0x80000;
          sVar7 = movement_types[ppVar5->physics].speed + (short)(game_state.random % uVar12);
          ppVar5->speed = sVar7;
          if ((ppVar5->flags3 & 0x80000) != 0) {
            ppVar5->speed = sVar7 * 2;
          }
        }
      }
    }
    sVar7 = game_state.orders[uVar11].references + -1;
    game_state.orders[uVar11].references = sVar7;
    if (sVar7 == 0) {
      game_state.order_count = game_state.order_count - 1;
      uVar6 = game_state.orders[uVar11].object;
      if (uVar6 != 0) {
        delete_object(object_by_id[uVar6]);
      }
    }
    if (slot < '\0') {
      person->immediate_order = 0;
    }
    else {
      person->orders[slot] = 0;
    }
  }
  person->order_state = 0;
  leave_marching_formation(person);
  return;
}
