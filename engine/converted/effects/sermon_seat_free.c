#include "../original.h"

// 0049bc20
/* No listener sits exactly on this seat */

undefined4 sermon_seat_free(ushort param_1,int param_2)

{
  T_object *poVar1;
  undefined4 uVar2;
  ushort uVar3;
  T_object *poVar4;
  ushort uVar5;
  undefined2 local_2;

  uVar2 = 1;
  poVar4 = (T_object *)0x0;
  if (((param_1 != 0) && (poVar1 = object_by_id[param_1], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    poVar4 = poVar1;
  }
  if (poVar4 != (T_object *)0x0) {
    uVar5 = sermon_seats[param_2 * 2] + poVar4->x;
    uVar3 = sermon_seats[param_2 * 2 + 1] + poVar4->y;
    local_2 = CONCAT11((char)(uVar3 >> 8),(char)(uVar5 >> 8));
    poVar4 = object_by_id
             [(short)(&game_state.cells[0].first_object)
                     [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
    if (poVar4 != (T_object *)0x0) {
      while (((poVar4->class != 1 || (poVar4->state != 0x17)) ||
             ((poVar4->x != uVar5 || (poVar4->y != uVar3))))) {
        poVar4 = object_by_id[poVar4->cell_next];
        if (poVar4 == (T_object *)0x0) {
          return uVar2;
        }
      }
      uVar2 = 0;
    }
  }
  return uVar2;
}
