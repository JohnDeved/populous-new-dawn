#include "../original.h"

// 004336c0
/* Order 3: walk to a point */

byte step_move_order(T_person *person,uint param_2)

{
  ushort uVar1;
  undefined2 uVar2;
  ushort uVar3;
  undefined2 uVar4;
  uint in_EAX;
  uint uVar5;
  uint uVar6;
  undefined2 local_8;
  ushort uStack_6;
  short local_4;
  short sStack_2;

  uVar5 = in_EAX & 0xffffff00;
  if ((person->counter & 3) == 0) {
    if (person->vehicle != 0) {
      uVar1 = person->goal_x;
      uVar3 = person->goal_y;
      uVar2 = object_by_id[person->vehicle]->x;
      uVar4 = object_by_id[person->vehicle]->y;
      if (((person->flags4 & 0x2000000) != 0) ||
         (local_8 = CONCAT11((char)(person->goal_y >> 8),(char)(person->goal_x >> 8)),
         (terrain_categories
          [(&game_state.cells[0].category)[((local_8 & 0xfe) * 2 | local_8 & 0xfe00) * 4] & 0xf].
          kind & 2) != 0)) {
        uVar1 = (uVar1 & 0xfe00) + 0x100;
        uVar3 = (uVar3 & 0xfe00) + 0x100;
      }
      uVar5 = (int)(short)uVar1 - (int)(short)uVar2 >> 0x1f;
      uVar5 = ((int)(short)uVar1 - (int)(short)uVar2 ^ uVar5) - uVar5;
      if ((int)uVar5 < 0x161) {
        uVar5 = (int)(short)uVar3 - (int)(short)uVar4 >> 0x1f;
        uVar5 = ((int)(short)uVar3 - (int)(short)uVar4 ^ uVar5) - uVar5;
        if ((int)uVar5 < 0x161) {
          return CONCAT31((int3)(uVar5 >> 8),1);
        }
      }
      return uVar5 & 0xffffff00;
    }
    if ((person->flags4 & 0x4000000) != 0) {
      uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar6 = (int)uVar5 >> 0x1f;
      uVar6 = (uVar5 ^ uVar6) - uVar6;
      if (((int)uVar6 < 0x238) &&
         (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar6 = (int)uVar5 >> 0x1f,
         uVar6 = (uVar5 ^ uVar6) - uVar6, (int)uVar6 < 0x238)) {
        return CONCAT31((int3)(uVar6 >> 8),1);
      }
      return uVar6 & 0xffffff00;
    }
    uVar5 = person_reached_order(person,(byte *)param_2);
  }
  return uVar5;
}
