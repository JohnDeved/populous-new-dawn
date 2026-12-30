#include "../original.h"

// 004f5300
/* Whether a tribe's Shaman stands in the square of cells around a marker */

undefined4 is_shaman_near_marker(T_tribe *tribe,int wanted_tribe,int marker,int radius)

{
  int iVar1;
  int iVar2;
  T_object *poVar3;
  int iVar4;
  char local_c;
  char cStack_b;
  undefined2 local_a;

  iVar1 = radius * 2 + 1;
  local_c = (char)level_header.markers[marker];
  cStack_b = (char)(level_header.markers[marker] >> 8);
  cStack_b = cStack_b + (char)radius * -2;
  iVar2 = iVar1;
  do {
    local_a = CONCAT11(cStack_b,local_c + (char)radius * -2);
    iVar4 = iVar1;
    if (iVar2 == 0) {
      return 0;
    }
    for (; iVar4 != 0; iVar4 = iVar4 + -1) {
      for (poVar3 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
        if (((poVar3->class == 1) && (poVar3->model == 7)) && (poVar3->tribe == wanted_tribe)) {
          return 1;
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    iVar2 = iVar2 + -1;
    cStack_b = PART(local_a,1,1) + '\x02';
  } while( true );
}
