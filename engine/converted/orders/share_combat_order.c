#include "../original.h"

// 00520480
/* Give an immediate order to similar people in the cell with the same current order */

void share_combat_order(T_person *person,uint order_index)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  byte bVar4;
  undefined1 uVar5;
  T_person *ppVar6;
  undefined2 local_2;

  bVar1 = person->model;
  bVar2 = person->tribe;
  bVar3 = person->state;
  bVar4 = person->order_state;
  uVar5 = (undefined1)(person->x >> 8);
  if ((person->flags4 & 0x800) == 0) {
    local_2 = CONCAT11((char)(person->y >> 8),uVar5);
    for (ppVar6 = (T_person *)
                  object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]]; ppVar6 != (T_person *)0x0;
        ppVar6 = (T_person *)object_by_id[ppVar6->cell_next]) {
      if ((((person != ppVar6) && (ppVar6->class == 1)) && (ppVar6->model == bVar1)) &&
         ((((int)ppVar6->tribe == (uint)bVar2 && (ppVar6->state == bVar3)) &&
          ((ppVar6->immediate_order == 0 && (ppVar6->order_state == bVar4)))))) {
        ppVar6->flags2 = ppVar6->flags2 | 0x10;
        attach_person_order(ppVar6,(ushort)order_index,-1);
      }
    }
  }
  else {
    local_2 = CONCAT11((char)(person->y >> 8),uVar5);
    ppVar6 = (T_person *)
             object_by_id
             [(short)(&game_state.cells[0].first_object)
                     [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
    if (ppVar6 != (T_person *)0x0) {
      do {
        if (((person != ppVar6) && (ppVar6->class == 1)) &&
           ((ppVar6->model == bVar1 &&
            (((((ppVar6->flags4 & 0x800) != 0 && ((int)ppVar6->tribe == (uint)bVar2)) &&
              (ppVar6->state == bVar3)) &&
             ((ppVar6->immediate_order == 0 && (ppVar6->order_state == bVar4)))))))) {
          ppVar6->flags2 = ppVar6->flags2 | 0x10;
          attach_person_order(ppVar6,(ushort)order_index,-1);
        }
        ppVar6 = (T_person *)object_by_id[ppVar6->cell_next];
      } while (ppVar6 != (T_person *)0x0);
      return;
    }
  }
  return;
}
