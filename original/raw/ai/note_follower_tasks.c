#include "../original.h"

// 004f42c0
/* One tribe per turn: store what each follower is busy with in bits 12 to 14 of person.assignment
    */

void note_follower_tasks(void)

{
  byte bVar1;
  T_person *ppVar2;
  T_object *poVar3;
  ushort uVar4;
  uint uVar5;
  T_order *poVar6;
  ushort uVar7;
  T_object *poVar8;
  undefined2 local_2;

  if (game_state.tribes_in_level != 0) {
    for (ppVar2 = game_state.tribes[game_state.turn % (uint)game_state.tribes_in_level].people;
        ppVar2 != (T_person *)0x0; ppVar2 = (T_person *)ppVar2->next_in_list) {
      uVar4 = ppVar2->assignment;
      uVar7 = uVar4 & 0x8fff;
      ppVar2->assignment = uVar7;
      ppVar2->assignment = uVar7 | 0x6000;
      if ((((person_state_types[ppVar2->state].flags & 8) != 0) && (ppVar2->task == 0)) ||
         ((ppVar2->flags3 & 1) != 0)) {
        ppVar2->assignment = uVar4 & 0x8fff;
      }
      if ((ppVar2->state == 10) || (ppVar2->state == 0x21)) {
        poVar6 = (T_order *)0x0;
        uVar5 = (uint)ppVar2->immediate_order;
        if ((uVar5 != 0) || (uVar5 = (uint)ppVar2->orders[ppVar2->order_cursor], uVar5 != 0)) {
          poVar6 = game_state.orders + uVar5;
        }
        if (((poVar6 == (T_order *)0x0) || ((poVar6->flags & 1) != 0)) || (poVar6->command != 6))
        goto LAB_004f43a3;
        uVar4 = ppVar2->assignment & 0x8fff;
        ppVar2->assignment = uVar4;
        uVar4 = uVar4 | 0x1000;
        goto LAB_004f4492;
      }
LAB_004f43a3:
      if ((ppVar2->flags2 & 0x800000) != 0) {
        local_2 = CONCAT11((char)(ppVar2->y >> 8),(char)(ppVar2->x >> 8));
        poVar8 = (T_object *)0x0;
        uVar5 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] &
                0x3ff;
        if ((((short)uVar5 != 0) && (poVar3 = object_by_id[uVar5], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar8 = poVar3;
        }
        if ((poVar8 != (T_object *)0x0) && (poVar8->class == 2)) {
          bVar1 = poVar8->model;
          if ((unit_type_array_building[bVar1].flags & 1) == 0) {
            if ((unit_type_array_building[bVar1].flags & 0x20) == 0) goto LAB_004f4496;
            if (bVar1 == 3) {
              uVar4 = ppVar2->assignment & 0x8fff;
              ppVar2->assignment = uVar4;
              uVar4 = uVar4 | 0x2000;
            }
            else if ((uint)unit_type_array_building[bVar1].slots == (int)(char)poVar8->field_0xa6) {
              uVar4 = ppVar2->assignment & 0x8fff;
              ppVar2->assignment = uVar4;
              uVar4 = uVar4 | 0x4000;
            }
            else {
              uVar4 = ppVar2->assignment & 0x8fff;
              ppVar2->assignment = uVar4;
              uVar4 = uVar4 | 0x3000;
            }
          }
          else {
            uVar4 = ppVar2->assignment & 0x8fff;
            ppVar2->assignment = uVar4;
            uVar4 = uVar4 | 0x5000;
          }
LAB_004f4492:
          ppVar2->assignment = uVar4;
        }
      }
LAB_004f4496:
    }
  }
  return;
}
