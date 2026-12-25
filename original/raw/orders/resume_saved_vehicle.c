#include "../original.h"

// 0043d2f0
/* With an empty queue: board the balloon again that the person was in */

undefined1 resume_saved_vehicle(T_person *person)

{
  ushort uVar1;
  ushort uVar2;
  T_object *poVar3;
  bool bVar4;
  char cVar5;
  int iVar6;
  uint uVar7;
  T_order *poVar8;
  T_object *object;
  undefined1 local_7;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  local_7 = 0;
  uVar1 = person->saved_vehicle;
  if (uVar1 != 0) {
    if ((person->vehicle == 0) || (bVar4 = true, (person->flags4 & 0x2000000) == 0)) {
      bVar4 = false;
    }
    if (!bVar4) {
      object = (T_object *)0x0;
      if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        object = poVar3;
      }
      if (((((object != (T_object *)0x0) && (object->class == 4)) &&
           (((unit_type_array_vehicle[object->model].flags & 1) != 0 &&
            ((object->tribe == person->tribe || (object->field_0x9e == '\0')))))) &&
          ((char)object->field_0x9e < unit_type_array_vehicle[object->model].seats)) &&
         (((cVar5 = balloon_can_board(object), cVar5 != '\0' &&
           (cVar5 = person_step_collision(person,(T_position *)&object->x), cVar5 == '\0')) &&
          (iVar6 = calc_distance_toroidal((short *)&person->x,(short *)&object->x), iVar6 < 0x3001))
         )) {
        cVar5 = '\0';
        if ((person->flags4 & 0x800) == 0) {
          cVar5 = '\x01' - ((1 << (person->model & 0x1f) & order_types[0x16].people) == 0);
        }
        else if ((PART(order_types[0x16].flags,3,1) & 4) != 0) {
          cVar5 = '\x01';
        }
        iVar6 = 0;
        if (cVar5 != '\0') {
          uVar7 = 0;
          bVar4 = false;
          poVar8 = game_state.orders + (short)game_state.order_cursor;
          do {
            if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar8) {
              poVar8 = game_state.orders + 1;
            }
            if (poVar8->references == 0) {
              bVar4 = true;
              break;
            }
            iVar6 = iVar6 + 1;
            poVar8 = poVar8 + 1;
          } while (iVar6 < 800);
          if (bVar4) {
            poVar8->flags = 0;
            poVar8->command = 0;
            uVar7 = ((int)(poVar8 + -0xec0d2) + 4) / 10;
            poVar8->object = 0;
            game_state.order_cursor = (short)uVar7 + 1;
            if (799 < (short)game_state.order_cursor) {
              game_state.order_cursor = 1;
            }
          }
          if ((uVar7 & 0xffff) != 0) {
            local_7 = 1;
            local_4 = person->saved_vehicle;
            uVar1 = object->x;
            uVar2 = object->y;
            person->order_cursor = 0;
            local_6 = CONCAT11((char)(uVar2 >> 8),(char)(uVar1 >> 8)) & 0xfefe;
            local_2 = local_6;
            fill_order((ushort)uVar7,0x16,(uint *)&local_4,0x20);
            attach_person_order(person,(ushort)uVar7,person->order_cursor);
          }
        }
      }
    }
    person->saved_vehicle = 0;
  }
  return local_7;
}
