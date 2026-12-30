#include "../original.h"

// 004f34a0
/* Find a Stone Head in the 3 x 3 cells around a marker */

T_object * find_stone_head_at_marker(int param_1)

{
  T_object *poVar1;
  int iVar2;
  int iVar3;
  undefined2 local_4;
  undefined2 local_2;

  iVar2 = 3;
  PART(local_4,0,1) = (char)level_header.markers[param_1];
  PART(local_4,0,1) = (char)local_4 + -2;
  PART(local_4,1,1) = (char)(level_header.markers[param_1] >> 8);
  local_4 = CONCAT11(PART(local_4,1,1) + -2,(char)local_4);
  local_2 = local_4;
  do {
    for (iVar3 = 3; iVar3 != 0; iVar3 = iVar3 + -1) {
      for (poVar1 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
          poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
        if ((poVar1->class == 5) && (poVar1->model == 9)) {
          return poVar1;
        }
      }
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
    }
    iVar2 = iVar2 + -1;
    local_2 = CONCAT11(PART(local_2,1,1) + '\x02',(char)local_4);
    if (iVar2 == 0) {
      return (T_object *)0x0;
    }
  } while( true );
}
