#include "../original.h"

// 00447d20
/* Every 8 turns note in flag bits which people and creature models are close by */

void note_creature_neighbours(T_object *object)

{
  T_object *poVar1;
  byte index;
  char cVar2;
  undefined2 local_c;
  undefined2 local_a;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  if ((object->counter + 1 & 7) == 0) {
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xffffff80;
    index = start_cell_search('\x02',object->angle,0,2);
    if (index != 0) {
      local_c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      cVar2 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
      while (cVar2 != '\0') {
        local_a = CONCAT11((char)frame_8.local_8 * '\x02' + PART(local_c,1,1),
                           (char)frame_8.local_4 * '\x02' + (char)local_c);
        for (poVar1 = object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
            poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
          if (poVar1->class == 1) {
            *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 1;
          }
          else if (poVar1->class == 3) {
            switch(poVar1->model) {
            case 1:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 2;
              break;
            case 2:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 4;
              break;
            case 3:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 8;
              break;
            case 4:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x10;
              break;
            case 5:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x20;
              break;
            case 6:
              *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x40;
            }
          }
        }
        cVar2 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
      }
      end_cell_search(index);
    }
  }
  return;
}
