#include "../original.h"

// 00501e90
/* Add the marked people nearby to a new formation until 11 places are filled. */

void recruit_marching_people(T_person *formation,T_person *leader,T_object *object)

{
  byte bVar1;
  T_object *poVar2;
  byte index;
  char cVar3;
  int iVar4;
  ushort *puVar5;
  undefined2 local_c;
  undefined2 local_a;
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  frame_8.local_4 = 0;
  frame_8.local_8 = 0;
  if (leader != (T_person *)0x0) {
    leader->flags3 = leader->flags3 & 0xffffffef;
  }
  index = start_cell_search('\x02',0,0,3);
  if (index != 0) {
    local_c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    cVar3 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
    while (cVar3 != '\0') {
      local_a = CONCAT11((char)frame_8.local_8 * '\x02' + PART(local_c,1,1),
                         (char)frame_8.local_4 * '\x02' + (char)local_c);
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((((poVar2->flags3 & 0x10) != 0) &&
            (poVar2->flags3 = poVar2->flags3 & 0xffffffef, formation != (T_person *)0x0)) &&
           (bVar1 = *(byte *)((int)&formation->anchor_x + 1), bVar1 < 0xb)) {
          *(ushort *)((int)formation->orders + (uint)bVar1 * 2 + -0x21) = poVar2->id;
          iVar4 = 0;
          puVar5 = &formation->anchor_y;
          *(char *)&formation->anchor_x = (char)formation->anchor_x + '\x01';
          do {
            if (*puVar5 == 0) break;
            puVar5 = puVar5 + 1;
            iVar4 = iVar4 + 1;
          } while (iVar4 < 0xc);
          *(char *)((int)&formation->anchor_x + 1) = (char)iVar4;
          poVar2->flags2 = poVar2->flags2 | 0x200000;
          poVar2->field_0x76 = poVar2->field_0x76 | 0x20;
          poVar2->speed = formation->speed / 2;
        }
      }
      cVar3 = next_search_cell(index,&frame_8.local_4,&frame_8.local_8);
    }
    end_cell_search(index);
  }
  return;
}
