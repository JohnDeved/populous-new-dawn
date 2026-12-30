#include "../original.h"

// 004f33d0
/* Find an own Tower, not under construction, in the 3 x 3 cells around a cell */

T_object * find_tower_near(T_tribe *tribe,ushort location)

{
  T_object *poVar1;
  int iVar2;
  undefined2 local_8;
  undefined2 local_6;
  int local_4;

  PART(local_8,0,1) = (char)location;
  PART(local_8,0,1) = (char)local_8 + -2;
  PART(local_8,1,1) = (char)(location >> 8);
  local_8 = CONCAT11(PART(local_8,1,1) + -2,(char)local_8);
  local_4 = 3;
  local_6 = local_8;
  do {
    for (iVar2 = 3; iVar2 != 0; iVar2 = iVar2 + -1) {
      poVar1 = object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
      if (poVar1 != (T_object *)0x0) {
        do {
          if ((((poVar1->tribe == tribe->index) && (poVar1->class == 2)) && (poVar1->model == 4)) &&
             (poVar1->state != 1)) {
            return poVar1;
          }
          poVar1 = object_by_id[poVar1->cell_next];
        } while (poVar1 != (T_object *)0x0);
      }
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
    }
    local_4 = local_4 + -1;
    local_6 = CONCAT11(PART(local_6,1,1) + '\x02',(char)local_8);
    if (local_4 == 0) {
      return (T_object *)0x0;
    }
  } while( true );
}
