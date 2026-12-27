#include "../original.h"

// 004f2980
/* Script command 1130: guarded places (helper objects of guard order 11, class 10 model 10) in a
   square of cells */

int count_guarded_places_near(byte cell_x,byte cell_y,int radius)

{
  int iVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  undefined2 local_6;

  iVar3 = 0;
  PART(local_6,1,1) = cell_y + (char)radius * -2;
  iVar1 = radius * 2 + 1;
  for (iVar4 = iVar1; local_6 = CONCAT11(PART(local_6,1,1),cell_x + (char)radius * -2), iVar5 = iVar1,
      iVar4 != 0; iVar4 = iVar4 + -1) {
    for (; iVar5 != 0; iVar5 = iVar5 + -1) {
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((poVar2->class == 10) && (poVar2->model == 10)) {
          iVar3 = iVar3 + 1;
        }
      }
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
    }
    PART(local_6,1,1) = PART(local_6,1,1) + '\x02';
  }
  return iVar3;
}
