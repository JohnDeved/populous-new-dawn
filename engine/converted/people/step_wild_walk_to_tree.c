#include "../original.h"

// 004d6970
/* State 5 */

byte step_wild_walk_to_tree(T_person *person)

{
  T_object *poVar1;
  byte bVar2;
  short sVar3;
  int iVar4;
  uint uVar5;
  uint uVar6;
  T_object *poVar7;

  bVar2 = 0;
  iVar4 = meet_someone_nearby(person);
  if (iVar4 == 0) {
    poVar7 = (T_object *)0x0;
    if (((person->target != 0) && (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0)
        ) && (poVar1->class != 0)) {
      poVar7 = poVar1;
    }
    if (poVar7 == (T_object *)0x0) {
      if (((byte)game_state.game_flags & 2) != 0) {
        if (person->model == 7) {
          return 0x27;
        }
        return person_types[person->model].default_state;
      }
      bVar2 = person_types[person->model].default_state;
    }
    else {
      sVar3 = person->timer + -1;
      person->timer = sVar3;
      if (sVar3 < 1) {
        if (((byte)game_state.game_flags & 2) == 0) {
          return person_types[person->model].default_state;
        }
        if (person->model == 7) {
          return 0x27;
        }
        return person_types[person->model].default_state;
      }
      if ((person->counter & 7) == 0) {
        set_direct_person_destination(person,(uint *)&poVar7->x);
      }
      uVar5 = (int)(short)poVar7->x - (int)(short)person->x;
      uVar6 = (int)uVar5 >> 0x1f;
      if (((int)((uVar5 ^ uVar6) - uVar6) < 0x78) &&
         (uVar5 = (int)(short)poVar7->y - (int)(short)person->y, uVar6 = (int)uVar5 >> 0x1f,
         (int)((uVar5 ^ uVar6) - uVar6) < 0x78)) {
        bVar2 = person_types[person->model].tree_delay >> 1;
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar5 >> 0xd | uVar5 * 0x80000;
        person->tree_delay = bVar2 + (char)(game_state.random % (uint)bVar2);
        return 0xf;
      }
    }
  }
  return bVar2;
}
