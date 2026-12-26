#include "../original.h"

// 00447430
/* First tree or plant in reach with wood left, not too high above the creature */

T_object * find_creature_tree(T_object *object)

{
  T_object *poVar1;
  byte index;
  char cVar2;
  uint uVar3;
  T_object *poVar4;
  T_object *poVar5;
  undefined2 local_c;
  undefined2 local_a;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  poVar4 = (T_object *)0x0;
  index = start_cell_search('\x02',object->heading,0,
                            unit_type_creature_ARRAY_005a7848[object->model].field_0x17);
  if (index != 0) {
    local_c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    poVar5 = poVar4;
    do {
      cVar2 = next_search_cell(index,&frame_8.local_8,&frame_8.local_4);
      poVar4 = poVar5;
      if (cVar2 == '\0') break;
      local_a = CONCAT11((char)frame_8.local_4 * '\x02' + PART(local_c,1,1),
                         (char)frame_8.local_8 * '\x02' + (char)local_c);
      uVar3 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
      if (((&game_state.cells[0].flags)[uVar3] & 2) != 0) {
        poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar3 * 2]];
        while ((poVar4 = poVar5, poVar1 != (T_object *)0x0 &&
               ((((poVar1->class != 5 || ((unit_type_array_scenery[poVar1->model].flags & 1) == 0))
                 || (*(short *)&poVar1->field_0x84 < 1)) ||
                (poVar4 = poVar1,
                (int)*(short *)&movement_types[object->physics].field_0x10 <
                (int)poVar1->height - (int)object->height))))) {
          poVar1 = object_by_id[poVar1->cell_next];
        }
      }
      poVar5 = poVar4;
    } while (poVar4 == (T_object *)0x0);
    end_cell_search(index);
  }
  return poVar4;
}
