#include "../original.h"

// 00439c30
/* Test for a person of the tribe a Spy copies, outdoors in the 3 x 3 cells around him */

undefined4 copied_tribe_person_nearby(T_object *object)

{
  char cVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  undefined2 local_4;
  undefined2 local_2;

  local_4 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  iVar4 = 3;
  cVar1 = (char)local_4 + -2;
  local_4 = CONCAT11(PART(local_4,1,1) + -2,cVar1);
  iVar3 = copied_tribe(object);
  local_2 = local_4;
  do {
    for (iVar5 = 3; iVar5 != 0; iVar5 = iVar5 + -1) {
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((((poVar2->class == 1) && ((poVar2->flags2 & 0x800000) == 0)) &&
            ((poVar2->flags2 & 0x20000) != 0)) && (poVar2->tribe == iVar3)) {
          return 1;
        }
      }
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
    }
    iVar4 = iVar4 + -1;
    local_2 = CONCAT11(PART(local_2,1,1) + '\x02',cVar1);
    if (iVar4 == 0) {
      return 0;
    }
  } while( true );
}
