#include "../original.h"

// 004f54f0
/* Count a tribe's people in the square of cells around a marker */

int count_people_near_marker(T_tribe *tribe,int wanted_tribe,int marker,int radius)

{
  int iVar1;
  int iVar2;
  T_object *poVar3;
  int iVar4;
  int iVar5;
  char local_c;
  char cStack_b;
  undefined2 local_a;

  iVar4 = 0;
  local_c = (char)level_header.markers[marker];
  cStack_b = (char)(level_header.markers[marker] >> 8);
  cStack_b = cStack_b + (char)radius * -2;
  iVar1 = radius * 2 + 1;
  for (iVar2 = iVar1; local_a = CONCAT11(cStack_b,local_c + (char)radius * -2), iVar5 = iVar1,
      iVar2 != 0; iVar2 = iVar2 + -1) {
    for (; iVar5 != 0; iVar5 = iVar5 + -1) {
      for (poVar3 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
        if ((poVar3->class == 1) && (poVar3->tribe == wanted_tribe)) {
          iVar4 = iVar4 + 1;
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    cStack_b = PART(local_a,1,1) + '\x02';
  }
  return iVar4;
}
