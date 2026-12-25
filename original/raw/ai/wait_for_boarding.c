#include "../original.h"

// 004d21e0
/* Drop members who cannot reach a vehicle; true when done or after 1800 turns */

undefined4 __cdecl
wait_for_boarding(T_tribe *tribe,int param_2,int param_3,int param_4,ushort param_5)

{
  bool bVar1;
  byte bVar2;
  undefined3 extraout_var;
  int iVar3;
  uint uVar4;
  undefined3 extraout_var_00;
  T_person *ppVar5;
  undefined2 local_6;
  undefined4 local_4;

  bVar1 = true;
  for (ppVar5 = tribe->people; ppVar5 != (T_person *)0x0; ppVar5 = (T_person *)ppVar5->next_in_list) {
    if (!bVar1) goto LAB_004d2373;
    bVar2 = is_person_in_task((T_building *)ppVar5,param_3 + 1);
    if ((CONCAT31(extraout_var,bVar2) != 0) && (ppVar5->vehicle == 0)) {
      bVar1 = false;
      iVar3 = is_route_blocked(ppVar5);
      if (iVar3 == 0) {
        iVar3 = has_active_order(ppVar5,0x16);
        if (iVar3 == 0) {
          *(ushort *)(param_2 + 0x42) = param_5;
        }
      }
      else {
        assign_person_to_task(ppVar5,0);
        clear_person_orders(ppVar5);
        cancel_obstacle_steering((T_object *)ppVar5);
        if ((ppVar5->flags2 & 0x100000) == 0) {
          ppVar5->previous_state = ppVar5->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar2 = ppVar5->model;
LAB_004d2293:
            bVar2 = person_types[bVar2].default_state;
          }
          else {
            bVar2 = ppVar5->model;
            if (bVar2 != 7) goto LAB_004d2293;
            bVar2 = 0x27;
          }
          empty_unit_function(ppVar5);
          ppVar5->state = bVar2;
          init_object_state((T_object *)ppVar5);
        }
        PART(local_4,0,2) = ppVar5->x;
        PART(local_4,2,2) = ppVar5->y;
        local_6 = CONCAT11((char)((ushort)PART(local_4,2,2) >> 8),
                           (char)((ushort)(undefined2)local_4 >> 8));
        uVar4 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar4 * 2] & 0x3ff],
                     (short *)&local_4);
        }
        ppVar5->anchor_x = (undefined2)local_4;
        ppVar5->anchor_y = PART(local_4,2,2);
        ppVar5->anchor_x = ((ushort)local_4 & 0xfe00) + 0x100;
        ppVar5->anchor_y = (ppVar5->anchor_y & 0xfe00) + 0x100;
        ppVar5->resting_slot = ppVar5->resting_slot & 0xf0;
        ppVar5->resting_slot = 0;
      }
    }
  }
  if (!bVar1) {
LAB_004d2373:
    if (param_4 < 0x709) {
      return 0;
    }
  }
  ppVar5 = tribe->people;
  if (ppVar5 != (T_person *)0x0) {
    do {
      bVar2 = is_person_in_task((T_building *)ppVar5,param_3 + 1);
      if ((CONCAT31(extraout_var_00,bVar2) != 0) && (ppVar5->vehicle == 0)) {
        assign_person_to_task(ppVar5,0);
      }
      ppVar5 = (T_person *)ppVar5->next_in_list;
    } while (ppVar5 != (T_person *)0x0);
  }
  return 1;
}
