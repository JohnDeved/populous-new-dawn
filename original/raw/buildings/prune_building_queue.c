#include "waiting.h"

// 00409580
/* Remove everyone from a building's queue who no longer waits there; returns how many stay. */

void prune_building_queue(T_building *building)

{
  byte *pbVar1;
  ushort uVar2;
  T_object *poVar3;
  bool bVar4;
  int iVar5;
  uint uVar6;
  T_order *poVar7;
  T_object *poVar8;
  int local_10;
  T_object *local_c;
  T_object *local_8;
  int local_4;

  iVar5 = 0;
  local_c = (T_object *)0x0;
  poVar8 = (T_object *)0x0;
  local_10 = -1;
  if (((building->queue_head != 0) &&
      (poVar3 = object_by_id[building->queue_head], (poVar3->flags2 & 1) == 0)) &&
     (poVar3->class != 0)) {
    poVar8 = poVar3;
  }
  if (poVar8 == (T_object *)0x0) {
    building->queue_head = 0;
  }
  local_4 = 0;
  poVar3 = local_c;
  while (local_c = poVar8, local_c != (T_object *)0x0) {
    local_8 = (T_object *)0x0;
    uVar2 = next_waiting(local_c);
    if (((uVar2 != 0) && (poVar8 = object_by_id[uVar2], (poVar8->flags2 & 1) == 0)) &&
       (poVar8->class != 0)) {
      local_8 = poVar8;
    }
    bVar4 = false;
    if ((local_c->class == 1) && ((local_c->state == 10 || (local_c->state == 0xe)))) {
      poVar7 = (T_order *)0x0;
      uVar6 = (uint)*(ushort *)&local_c->field_0x9b;
      if ((uVar6 != 0) ||
         (uVar6 = (uint)*(ushort *)(&local_c->field_0x8b + (uint)(byte)local_c->field_0xa6 * 2),
         uVar6 != 0)) {
        poVar7 = game_state.orders + uVar6;
      }
      if ((((poVar7 != (T_order *)0x0) && ((poVar7->flags & 1) == 0)) && (poVar7->command == 8)) &&
         ((building->id == poVar7->a && (local_c->substate == 3)))) {
        bVar4 = true;
      }
    }
    if (bVar4) {
      iVar5 = iVar5 + 1;
      if (uVar2 == 0) {
        *(undefined2 *)&local_c->field_0x85 = 0;  /* also instead of a number that is none, see waiting.h */
      }
    }
    else {
      if (poVar3 == (T_object *)0x0) {
        building->queue_head = uVar2;
      }
      else {
        *(ushort *)&poVar3->field_0x85 = uVar2;
      }
      if (local_10 < 0) {
        local_10 = local_4;
      }
      *(undefined2 *)&local_c->field_0x85 = 0;
      local_c->flags3 = local_c->flags3 & 0xffffffdf;
      local_c = poVar3;
    }
    local_4 = local_4 + 1;
    poVar8 = local_8;
    poVar3 = local_c;
  }
  if (local_10 < 0) {
    local_10 = 0;
  }
  if (0xff < local_10) {
    local_10 = 0xff;
  }
  pbVar1 = (byte *)((int)&building->building_flags + 1);
  *pbVar1 = *pbVar1 | 0x20;
  building->queue_from = (byte)local_10;
  return;
}
