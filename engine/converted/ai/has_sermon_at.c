#include "../original.h"

// 004f5680
/* Whether an own Preacher preaches in a cell, or optionally is ordered to */

undefined4 has_sermon_at(T_tribe *tribe,ushort param_2,int param_3)

{
  T_person *ppVar1;
  char cVar2;
  uint uVar3;
  int iVar4;

  for (ppVar1 = (T_person *)
                object_by_id
                [(short)(&game_state.cells[0].first_object)
                        [((param_2 & 0xfe) * 2 | param_2 & 0xfe00) * 2]]; ppVar1 != (T_person *)0x0;
      ppVar1 = (T_person *)object_by_id[ppVar1->cell_next]) {
    if (((ppVar1->class == 1) && (tribe->index == ppVar1->tribe)) &&
       (cVar2 = has_sermon_order(ppVar1), cVar2 != '\0')) {
      return 1;
    }
  }
  if (param_3 != 0) {
    for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
      if ((ppVar1->model == 4) && (cVar2 = has_sermon_order(ppVar1), cVar2 != '\0')) {
        iVar4 = 0;
        uVar3 = (uint)ppVar1->immediate_order;
        if ((uVar3 != 0) || (uVar3 = (uint)ppVar1->orders[ppVar1->order_cursor], uVar3 != 0)) {
          iVar4 = uVar3 * 10 + 0x938830;
        }
        if ((iVar4 != 0) && (*(ushort *)(iVar4 + 6) == param_2)) {
          return 1;
        }
      }
    }
  }
  return 0;
}
