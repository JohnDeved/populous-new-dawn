#include "../original.h"

// 00502660
/* Fly, spin, bounce and remove a piece of building debris. */

void step_building_debris(T_object *object)

{
  ushort *pos;
  uint uVar1;
  ushort uVar2;
  char cVar3;
  short sVar4;
  T_object *poVar5;
  uint uVar6;

  if (*(ushort *)&object->field_0x9f == 0) {
    move_effect(object);
  }
  else {
    cVar3 = step_tornado_carry(object,*(ushort *)&object->field_0x9f);
    if (cVar3 == '\0') {
      *(undefined2 *)&object->field_0x9f = 0;
    }
  }
  object->angle = *(short *)&object->field_0x98 + object->angle & 0x7ff;
  *(ushort *)&object->field_0x6c =
       *(short *)&object->field_0x9a + *(short *)&object->field_0x6c & 0x7ff;
  *(ushort *)&object->field_0x6e =
       *(short *)&object->field_0x9c + *(short *)&object->field_0x6e & 0x7ff;
  if ((object->flags4 & 0x400) == 0) {
    pos = &object->x;
    uVar2 = CONCAT11((char)(object->y >> 8),(char)(*pos >> 8));
    if ((terrain_categories
         [(&game_state.cells[0].category)[((uVar2 & 0xfe) * 2 | uVar2 & 0xfe00) * 4] & 0xf].kind & 2
        ) == 0) {
      poVar5 = create_object(7,3,object->tribe,(T_position *)pos);
      if (poVar5 != (T_object *)0x0) {
        play_sound(poVar5,0x13,0);
      }
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      uVar1 = uVar6 >> 0xd;
      game_state.random = uVar1 | uVar6 * 0x80000;
      if (((uVar1 & 1) == 0) && (0x1f < *(short *)&object->field_0x96)) {
        sVar4 = *(short *)&object->field_0x96 >> 1;
        *(short *)&object->field_0x96 = sVar4;
        object->push_height = sVar4;
        return;
      }
      remove_object(object);
      return;
    }
    remove_object(object);
    create_object(7,0x41,object->tribe,(T_position *)pos);
  }
  return;
}
