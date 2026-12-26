#include "../original.h"

// 004476c0
/* Stay near the herd leader; drink or eat when it does */

char follow_herd_leader(T_object *object)

{
  T_object *poVar1;
  char cVar2;
  uint uVar3;
  uint uVar4;
  T_object *poVar5;
  uint uVar6;
  uint uVar7;
  struct __attribute__((packed)) { short local_8; short local_6; ushort local_4[2]; } frame_8;

  if (((object->model == 1) && (*(short *)&object->field_0x8a < 1)) &&
     (cVar2 = find_creature_food(object,0), cVar2 != '\0')) {
    return cVar2;
  }
  poVar5 = (T_object *)0x0;
  if (((*(ushort *)&object->field_0x88 != 0) &&
      (poVar1 = object_by_id[*(ushort *)&object->field_0x88], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    poVar5 = poVar1;
  }
  if (poVar5 == (T_object *)0x0) {
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffdff;
    *(undefined2 *)&object->field_0x88 = 0;
  }
  else {
    if (poVar5->state == 3) {
      if ((object->counter & 0xf) == 0) {
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x800;
        cVar2 = reserve_creature_water
                          (&object->x,frame_8.local_4,object->angle,
                           unit_type_creature_ARRAY_005a7848[object->model].field_0x17,object);
        if (cVar2 != '\0') {
          set_planned_person_destination(object,frame_8.local_4);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffff7ff;
          return '\x03';
        }
      }
      return '\0';
    }
    if (poVar5->state == 0xb) {
      cVar2 = find_creature_food(object,0);
      return cVar2;
    }
    if ((object->counter & 0xf) == 0) {
      uVar6 = (uint)poVar5->x - (uint)object->x;
      uVar7 = uVar6;
      if ((int)uVar6 < 0) {
        uVar7 = -uVar6;
      }
      uVar3 = uVar6;
      if (((uVar7 & 0x8000) != 0) && (uVar3 = uVar7 - 0x10000, (int)uVar6 < 1)) {
        uVar3 = 0x10000 - uVar7;
      }
      if ((int)uVar3 < 0) {
        uVar7 = uVar6;
        if ((int)uVar6 < 0) {
          uVar7 = -uVar6;
        }
        uVar3 = uVar6;
        if (((uVar7 & 0x8000) != 0) && (uVar3 = uVar7 - 0x10000, (int)uVar6 < 1)) {
          uVar3 = 0x10000 - uVar7;
        }
        uVar6 = -uVar3;
      }
      else {
        uVar7 = uVar6;
        if ((int)uVar6 < 0) {
          uVar7 = -uVar6;
        }
        if ((uVar7 & 0x8000) != 0) {
          if ((int)uVar6 < 1) {
            uVar6 = 0x10000 - uVar7;
          }
          else {
            uVar6 = uVar7 - 0x10000;
          }
        }
      }
      uVar7 = (uint)poVar5->y - (uint)object->y;
      uVar3 = uVar7;
      if ((int)uVar7 < 0) {
        uVar3 = -uVar7;
      }
      uVar4 = uVar7;
      if (((uVar3 & 0x8000) != 0) && (uVar4 = uVar3 - 0x10000, (int)uVar7 < 1)) {
        uVar4 = 0x10000 - uVar3;
      }
      if ((int)uVar4 < 0) {
        uVar3 = uVar7;
        if ((int)uVar7 < 0) {
          uVar3 = -uVar7;
        }
        uVar4 = uVar7;
        if (((uVar3 & 0x8000) != 0) && (uVar4 = uVar3 - 0x10000, (int)uVar7 < 1)) {
          uVar4 = 0x10000 - uVar3;
        }
        uVar7 = -uVar4;
      }
      else {
        uVar3 = uVar7;
        if ((int)uVar7 < 0) {
          uVar3 = -uVar7;
        }
        if ((uVar3 & 0x8000) != 0) {
          if ((int)uVar7 < 1) {
            uVar7 = 0x10000 - uVar3;
          }
          else {
            uVar7 = uVar3 - 0x10000;
          }
        }
      }
      if ((int)(uVar6 + uVar7) < 0x201) {
        return '\x05';
      }
      uVar7 = game_state.random * 0x24a1 + 0x24df;
      uVar6 = uVar7 >> 0xd;
      frame_8.local_8 = ((ushort)uVar6 & 0x7ff) + poVar5->x + -0x400;
      uVar7 = (uVar6 | uVar7 * 0x80000) * 0x24a1 + 0x24df;
      uVar6 = uVar7 >> 0xd;
      game_state.random = uVar6 | uVar7 * 0x80000;
      frame_8.local_6 = ((ushort)uVar6 & 0x7ff) + poVar5->y + -0x400;
      set_planned_person_destination(object,&frame_8.local_8);
      return '\0';
    }
  }
  return '\0';
}
