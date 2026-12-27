#include "../original.h"

// 00446b60
/* State 15: flee for 30 turns in a random direction at six times the speed, with the herd */

void init_creature_flee(T_object *object)

{
  int iVar1;
  ushort uVar2;
  T_object *object_00;
  ulonglong uVar3;
  uint uVar4;
  uint uVar5;

  *(undefined2 *)&object->field_0x84 = 0x1e;
  iVar1 = movement_types[object->physics].speed * 6;
  object->speed = (short)iVar1;
  uVar5 = game_state.random * 0x24a1 + 0x24df;
  uVar4 = uVar5 >> 0xd;
  game_state.random = uVar4 | uVar5 * 0x80000;
  release_route(object);
  uVar5 = object->flags2;
  object->flags2 = uVar5 | 0x80;
  object->flags2 = uVar5 | 0x1080;
  object->turn_to_x = (ushort)uVar4 & 0x7ff;
  if ((object->field_0x7f & 2) != 0) {
    for (object_00 = creatures_by_model[object->model]; object_00 != (T_object *)0x0;
        object_00 = object_00->next_in_list) {
      if (((*(short *)&object_00->field_0x88 == *(short *)&object->field_0x88) ||
          ((uint)object_00->id == (int)*(short *)&object->field_0x88)) && (object_00 != object)) {
        *(undefined2 *)&object_00->field_0x84 = 0x1e;
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar5 >> 0xd | uVar5 * 0x80000;
        object_00->speed =
             ((short)(game_state.random % (uint)((int)(iVar1 + (iVar1 >> 0x1f & 3U)) >> 2)) -
             (short)((int)(iVar1 + (iVar1 >> 0x1f & 7U)) >> 3)) + (short)iVar1;
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar5 >> 0xd | uVar5 * 0x80000;
        uVar2 = object->turn_to_x;
        uVar3 = (ulonglong)game_state.random;
        release_route(object_00);
        uVar5 = object_00->flags2;
        object_00->flags2 = uVar5 | 0x80;
        object_00->flags2 = uVar5 | 0x1080;
        object_00->turn_to_x = uVar2 + (short)(uVar3 % 0x72);
        object_00->state = 0xf;
      }
    }
  }
  return;
}
