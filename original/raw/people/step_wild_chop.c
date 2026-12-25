#include "../original.h"

// 004d6be0
/* State 15 */

uint step_wild_chop(T_person *person)

{
  byte bVar1;
  ushort uVar2;
  undefined4 in_EAX;
  undefined2 uVar6;
  uint uVar3;
  undefined2 extraout_var;
  T_object *poVar4;
  uint uVar5;
  T_object *extraout_EAX;
  short sVar7;
  T_object *poVar8;
  undefined4 uVar9;
  ushort local_6;

  uVar6 = (undefined2)((uint)in_EAX >> 0x10);
  if ((person->flags4 & 0x10) == 0) {
    uVar3 = cosmetic_random * 0x24a1 + 0x24df;
    uVar5 = uVar3 >> 0xd;
    cosmetic_random = uVar5 | uVar3 * 0x80000;
    if ((uVar5 & 1) == 0) {
      uVar9 = 0xbe;
    }
    else {
      uVar9 = 3;
    }
    play_sound(person,uVar9,0);
    uVar6 = extraout_var;
  }
  uVar2 = person->target;
  poVar4 = (T_object *)CONCAT22(uVar6,uVar2);
  poVar8 = (T_object *)0x0;
  if (((uVar2 != 0) && (poVar4 = object_by_id[uVar2], (poVar4->flags2 & 1) == 0)) &&
     (poVar4->class != 0)) {
    poVar8 = poVar4;
  }
  if (poVar8 == (T_object *)0x0) {
    local_6 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
    poVar4 = (T_object *)((local_6 & 0xfe) * 2 | local_6 & 0xfe00);
    poVar8 = object_by_id[(short)(&game_state.cells[0].first_object)[(int)poVar4 * 2]];
    if (poVar8 != (T_object *)0x0) {
      poVar4 = (T_object *)0x0;
      do {
        if (((poVar8->class == 1) && (poVar8->model != 1)) && (*(short *)&poVar8->draw_stage != 0))
        break;
        poVar8 = object_by_id[poVar8->cell_next];
      } while (poVar8 != (T_object *)0x0);
      if (poVar8 != (T_object *)0x0) {
        if ((person->flags2 & 0x100000) == 0) {
          person->previous_state = person->state;
          empty_unit_function(person);
          person->state = 0x22;
          init_object_state((T_object *)person);
          poVar4 = extraout_EAX;
        }
        uVar2 = poVar8->id;
        person->target = uVar2;
        return CONCAT22((short)((uint)poVar4 >> 0x10),uVar2) & 0xffffff00;
      }
    }
    person->timer = 0;
  }
  uVar5 = (uint)poVar4 & 0xffffff00;
  sVar7 = person->timer + -1;
  person->timer = sVar7;
  if ((sVar7 < 1) || ((person->flags2 & 0x2004) != 0)) {
    if (((byte)game_state.game_flags & 2) != 0) {
      bVar1 = person->model;
      if (bVar1 == 7) {
        return CONCAT31((int3)((uint)poVar4 >> 8),0x27);
      }
      return CONCAT31((int3)((uint)bVar1 * 5 >> 8),person_types[bVar1].default_state);
    }
    uVar5 = (uint)person_types[person->model].default_state;
  }
  return uVar5;
}
