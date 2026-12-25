#include "../original.h"

// 00517f10
/* Test whether a building's cell is closed to a person who has no business with that building. */

undefined4 building_blocks_person(T_person *person,T_cell *cell)

{
  uint uVar1;
  T_object *poVar2;
  undefined4 uVar3;
  T_object *poVar4;
  ushort uVar5;
  undefined2 local_2;

  uVar3 = 0;
  uVar1 = person->flags4;
  uVar5 = cell->building & 0x3ff;
  poVar4 = object_by_id[uVar5];
  if ((uVar1 & 1) == 0) {
    if ((uVar1 & 2) == 0) {
      if ((uVar1 & 4) == 0) {
        if ((uVar1 & 0x10000) != 0) {
          poVar4 = (T_object *)0x0;
          if (((person->target != 0) &&
              (poVar2 = object_by_id[person->target], (poVar2->flags2 & 1) == 0)) &&
             (poVar2->class != 0)) {
            poVar4 = poVar2;
          }
          if (poVar4 != (T_object *)0x0) {
            local_2 = CONCAT11((char)(poVar4->y >> 8),(char)(poVar4->x >> 8));
            uVar5 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2];
            if (((uVar5 & 0x3ff) != 0) && (((cell->building ^ uVar5) & 0x3ff) == 0)) {
              return 0;
            }
          }
          return 1;
        }
      }
      else if (person->work_target != uVar5) {
        return 1;
      }
    }
    else {
      if (poVar4->state == 1) {
        return 1;
      }
      if (person->work_target != uVar5) {
        return 1;
      }
    }
  }
  else if (poVar4->state == 1) {
    if ((person->work_target != 0) &&
       ((int)*(short *)&object_by_id[person->work_target]->field_0x92 != (uint)uVar5)) {
      return 1;
    }
  }
  else if (poVar4->tribe != person->tribe) {
    uVar3 = 1;
  }
  return uVar3;
}
