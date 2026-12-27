#include "../original.h"

// 00447e90
/* First object of a class and model (0 any) in reach, not too high above the creature */

T_object * find_creature_prey(T_object *object,byte class,byte model)

{
  T_object *poVar1;
  byte index;
  char cVar2;
  T_object *poVar3;
  T_object *poVar4;
  undefined2 local_10;
  undefined2 local_e;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  poVar3 = (T_object *)0x0;
  index = start_cell_search('\x02',object->angle,0,
                            unit_type_creature_ARRAY_005a7848[object->model].field_0x17);
  if (index != 0) {
    local_10 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    poVar4 = poVar3;
    do {
      cVar2 = next_search_cell(index,&frame_8.local_8,&frame_8.local_4);
      poVar3 = poVar4;
      if (cVar2 == '\0') break;
      local_e = CONCAT11((char)frame_8.local_4 * '\x02' + PART(local_10,1,1),
                         (char)frame_8.local_8 * '\x02' + (char)local_10);
      poVar1 = object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2]];
      while ((poVar3 = poVar4, poVar1 != (T_object *)0x0 &&
             ((poVar1->class != class ||
              (((poVar1->model != model && (model != 0)) ||
               (poVar3 = poVar1,
               (int)*(short *)&movement_types[object->physics].field_0x10 <
               (int)poVar1->height - (int)object->height))))))) {
        poVar1 = object_by_id[poVar1->cell_next];
      }
      poVar4 = poVar3;
    } while (poVar3 == (T_object *)0x0);
    end_cell_search(index);
  }
  return poVar3;
}
