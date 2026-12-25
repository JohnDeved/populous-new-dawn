#include "../original.h"

// 00444f60
/* Write the staged order of a packet, give it to the selected people and restart them */

void carry_out_order_packet(T_tribe *tribe,int param_2)

{
  uint uVar1;
  T_person *ppVar2;
  T_object *poVar3;
  T_person *ppVar4;
  bool bVar5;
  bool bVar6;
  bool bVar7;
  bool bVar8;
  uint uVar9;
  T_object *poVar10;
  ushort *puVar11;
  byte bVar12;
  uint uVar13;
  int iVar14;
  T_person *ppVar15;
  bool bVar16;
  bool bVar17;
  byte local_1d;

  bVar5 = false;
  bVar8 = false;
  bVar16 = false;
  bVar6 = false;
  uVar13 = (uint)*(byte *)(param_2 + 0xc);
  bVar7 = false;
  local_1d = 0;
  switch(uVar13) {
  case 0x1e:
    bVar8 = true;
    bVar5 = true;
    break;
  case 0x37:
  case 0x38:
  case 0x39:
  case 0x3a:
  case 0x3b:
  case 0x3c:
  case 0x3d:
  case 0x3e:
  case 0x57:
  case 0x58:
  case 0x59:
  case 0x5a:
  case 0x5b:
  case 0x5c:
  case 0x5d:
  case 0x5e:
    bVar7 = true;
    bVar5 = 0x56 < *(byte *)(param_2 + 0xc);
    if (bVar5) {
      uVar13 = uVar13 - 0x20;
    }
    uVar1 = *(uint *)(param_2 + 8);
    uVar9 = *(uint *)(param_2 + 4) & 0xffff;
    bVar16 = (uVar1 & 0x20000) != 0;
    bVar17 = (uVar1 & 0x40000) == 0;
    if ((uVar13 == 0x3e) || ((order_types[uVar9].flags & 0x2000) != 0)) {
      bVar5 = true;
    }
    if (boat_count == 0) {
LAB_00445042:
      if (!bVar17) goto LAB_00445046;
    }
    else {
      if (bVar17) {
        if (tribe->player_type == 2) {
          bVar6 = true;
        }
        goto LAB_00445042;
      }
LAB_00445046:
      local_1d = 0x40;
    }
    if (!bVar5) {
      local_1d = local_1d | 0x80;
    }
    bVar12 = (byte)(uVar13 - 0x37);
    write_staged_order(tribe,bVar12,(byte)uVar9,(short)(*(uint *)(param_2 + 4) >> 0x10),
                       (ushort)uVar1,local_1d);
    if (uVar13 - 0x37 == 0) {
      clear_selected_orders(tribe);
    }
    give_staged_order(tribe,bVar12);
    if (bVar6) {
      for (ppVar2 = tribe->people; ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)ppVar2->next_in_list)
      {
        if ((ppVar2->selection_flags & 0x80) != 0) {
          ppVar2->flags4 = ppVar2->flags4 | 0x200;
        }
      }
    }
    if (uVar13 == 0x3e) {
      bVar8 = true;
    }
  }
  remember_selection(tribe);
  if ((bVar5) && (clear_staged_orders(tribe), !bVar16)) {
    bVar8 = true;
  }
  if (bVar7) {
    for (ppVar2 = tribe->people; ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)ppVar2->next_in_list) {
      if (((((ppVar2->selection_flags & 0x80) != 0) && (ppVar2->state != 0x19)) &&
          (ppVar2->state != 0x1d)) &&
         (cancel_obstacle_steering((T_object *)ppVar2), (ppVar2->flags2 & 0x100000) == 0)) {
        ppVar2->previous_state = 0;
        if ((game_state.game_flags & 2) == 0) {
          bVar12 = ppVar2->model;
LAB_00445178:
          bVar12 = person_types[bVar12].default_state;
        }
        else {
          bVar12 = ppVar2->model;
          if (bVar12 != 7) goto LAB_00445178;
          bVar12 = 0x27;
        }
        empty_unit_function(ppVar2);
        ppVar2->state = bVar12;
        init_object_state((T_object *)ppVar2);
      }
    }
  }
  if (bVar8) {
    for (ppVar2 = tribe->people; ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)ppVar2->next_in_list) {
      ppVar2->flags3 = ppVar2->flags3 & 0xffffff7f;
      ppVar2->selection_flags = ppVar2->selection_flags & 0x7f;
      if (ppVar2->vehicle != 0) {
        poVar3 = object_by_id[ppVar2->vehicle];
        poVar10 = (T_object *)0x0;
        if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
          poVar10 = poVar3;
        }
        if (((poVar10 != (T_object *)0x0) && (poVar10->field_0x9e != '\0')) &&
           (iVar14 = (int)unit_type_array_vehicle[poVar10->model].seats, 0 < iVar14)) {
          puVar11 = (ushort *)&poVar10->field_0x7a;
          do {
            ppVar15 = (T_person *)0x0;
            if (((*puVar11 != 0) &&
                (ppVar4 = (T_person *)object_by_id[*puVar11], (ppVar4->flags2 & 1) == 0)) &&
               (ppVar4->class != 0)) {
              ppVar15 = ppVar4;
            }
            if ((ppVar15 != (T_person *)0x0) && (ppVar2 != ppVar15)) {
              ppVar15->flags3 = ppVar15->flags3 & 0xffffff7f;
              ppVar15->selection_flags = ppVar15->selection_flags & 0x7f;
            }
            puVar11 = puVar11 + 1;
            iVar14 = iVar14 + -1;
          } while (iVar14 != 0);
        }
      }
    }
  }
  set_pointer_tool(0,tribe);
  return;
}
