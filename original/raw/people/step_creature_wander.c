#include "../original.h"

// 00448d10
/* State 2: wander, and look for a herd, water or food */

char step_creature_wander(T_object *object)

{
  uint uVar1;
  char cVar2;
  short sVar3;
  uint uVar4;
  ushort local_4 [2];

  if (((*(uint *)&object->field_0x7e & 0x200) != 0) && (object->field_0x90 == '\0')) {
    cVar2 = follow_herd_leader(object);
    return cVar2;
  }
  if (0 < *(short *)&object->field_0x8c) goto LAB_00448d9f;
  if ((object->counter & 0xf) == 0) {
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x800;
    cVar2 = reserve_creature_water
                      (&object->x,local_4,object->angle,
                       unit_type_creature_ARRAY_005a7848[object->model].field_0x17,object);
    if (cVar2 == '\0') goto LAB_00448d95;
    set_planned_person_destination(object,local_4);
    cVar2 = '\x03';
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffff7ff;
  }
  else {
LAB_00448d95:
    cVar2 = '\0';
  }
  if (cVar2 != '\0') {
    return cVar2;
  }
LAB_00448d9f:
  if ((*(short *)&object->field_0x8a < 1) && (cVar2 = find_creature_food(object,0), cVar2 != '\0'))
  {
    return cVar2;
  }
  if ((object->field_0x7f & 1) != 0) {
    join_creature_herd(object);
  }
  sVar3 = *(short *)&object->field_0x84 + -1;
  *(short *)&object->field_0x84 = sVar3;
  if (sVar3 < 0) {
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
    *(short *)&object->field_0x84 =
         (short)((int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10
                >> 1) +
         (short)(game_state.random %
                (uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10);
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar1 = uVar4 >> 0xd;
    game_state.random = uVar1 | uVar4 * 0x80000;
    release_route(object);
    uVar4 = object->flags2;
    object->flags2 = uVar4 | 0x80;
    object->flags2 = uVar4 | 0x1080;
    object->turn_to_x = (ushort)uVar1 & 0x7ff;
  }
  return '\0';
}
