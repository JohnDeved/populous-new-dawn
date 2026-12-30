#include "../original.h"

// 004d66e0
/* Wild people: every 4 turns look at a random neighbour cell and maybe stop to greet */

undefined4 meet_someone_nearby(T_person *person)

{
  byte bVar1;
  T_object *object;
  bool bVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_10;
  ushort local_e;

  bVar2 = false;
  if ((person->counter & 3) != 0) {
    return 0;
  }
  local_e = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar3 = uVar3 >> 0xd | uVar3 * 0x80000;
  PART(local_10,0,1) = (char)local_e;
  PART(local_10,1,1) = (char)(local_e >> 8);
  uVar4 = uVar3 * 0x24a1 + 0x24df;
  game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
  local_10 = CONCAT11(PART(local_10,1,1) + (char)((ulonglong)game_state.random % 3) * '\x02' + -2,
                      (char)local_10 + (char)((ulonglong)uVar3 % 3) * '\x02' + -2);
  object = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_10 & 0xfe) * 2 | local_10 & 0xfe00) * 2]];
  do {
    if ((((object == (T_object *)0x0) || (bVar2)) ||
        ((bVar1 = object->class, bVar1 == 5 && (object->model == 9)))) ||
       ((bVar1 == 4 && (object->model == 3)))) goto LAB_004d6843;
    if ((bVar1 == 1) && (object->id != person->id)) {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      game_state.random = uVar3 | uVar4 * 0x80000;
      if (((byte)uVar3 & 0x7f) < 0x18) {
LAB_004d6843:
        if (object == (T_object *)0x0) {
          return 0;
        }
        if (bVar2) {
          return 0;
        }
        if ((person->flags2 & 0x100000) == 0) {
          person->previous_state = person->state;
          empty_unit_function(person);
          person->state = 0x22;
          init_object_state((T_object *)person);
        }
        person->target = object->id;
        if ((object->class == 1) && (object->model == 1)) {
          if ((object->flags2 & 0x100000) == 0) {
            object->field_0x7d = object->state;
            empty_unit_function(object);
            object->state = 0x22;
            init_object_state(object);
          }
          *(ushort *)&object->field_0x72 = person->id;
        }
        return 1;
      }
      bVar2 = true;
    }
    object = object_by_id[object->cell_next];
  } while( true );
}
