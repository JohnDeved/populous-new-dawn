#include "../original.h"

// 004f8cb0
/* First idle T_person outside; else one in a large Hut or alone in a Hut */

T_person * find_person_to_house(T_tribe *tribe)

{
  byte bVar1;
  T_object *poVar2;
  int iVar3;
  T_person *ppVar4;
  ushort uVar5;
  T_object *poVar6;
  undefined2 local_2;

  for (ppVar4 = tribe->people; ppVar4 != (T_person *)0x0; ppVar4 = (T_person *)ppVar4->next_in_list) {
    if (((((ppVar4->flags4 & 0x800) == 0) &&
         ((((game_state.game_flags & 0x10) == 0 || (ppVar4->model == 2)) &&
          (iVar3 = is_needed_in_vehicle(ppVar4), iVar3 == 0)))) &&
        (((iVar3 = is_person_available(ppVar4), iVar3 != 0 && ((ppVar4->flags2 & 0x800000) == 0)) &&
         ((ppVar4->assignment & 0x800) == 0)))) && (ppVar4->model != 7)) {
      return ppVar4;
    }
  }
  ppVar4 = tribe->people;
  if (ppVar4 != (T_person *)0x0) {
    do {
      if ((((game_state.game_flags & 0x10) == 0) || (ppVar4->model == 2)) &&
         ((ppVar4->flags2 & 0x800000) != 0)) {
        local_2 = CONCAT11((char)(ppVar4->y >> 8),(char)(ppVar4->x >> 8));
        poVar6 = (T_object *)0x0;
        uVar5 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] &
                0x3ff;
        if (((uVar5 != 0) && (poVar2 = object_by_id[uVar5], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar6 = poVar2;
        }
        if (((poVar6 != (T_object *)0x0) && (poVar6->class == 2)) &&
           ((bVar1 = poVar6->model, bVar1 != 4 &&
            ((unit_type_array_building[bVar1].flags & 0x20) != 0)))) {
          if (bVar1 == 3) {
            return ppVar4;
          }
          if (poVar6->field_0xa6 == '\x01') {
            return ppVar4;
          }
        }
      }
      ppVar4 = (T_person *)ppVar4->next_in_list;
    } while (ppVar4 != (T_person *)0x0);
  }
  return (T_person *)0x0;
}
