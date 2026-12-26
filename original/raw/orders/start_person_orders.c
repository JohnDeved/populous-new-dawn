#include "../original.h"

// 00432260
/* Start the current order: draw a speed, configure it, leave building or vehicle if needed */

void start_person_orders(T_person *person)

{
  T_object *poVar1;
  char cVar2;
  short sVar3;
  ushort angle;
  uint uVar4;
  uint uVar5;
  int iVar6;
  T_object *object;
  char local_19;
  struct __attribute__((packed)) { undefined8 local_18; T_position local_10; char gap_8[2]; T_position local_8; char tail[2]; } frame_18;

  if ((person->orders[person->order_cursor] == 0) && (person->immediate_order == 0)) {
    return;
  }
  person->order_phase = 0;
  person->flags4 = person->flags4 & 0xefffffff;
  uVar5 = (int)movement_types[person->physics].speed >> 2;
  if (uVar5 == 0) {
    uVar5 = 1;
  }
  uVar4 = game_state.random * 0x24a1 + 0x24df;
  PART(frame_18.local_18,4,4) = uVar4 >> 0xd | uVar4 * 0x80000;
  sVar3 = movement_types[person->physics].speed + (short)(PART(frame_18.local_18,4,4) % uVar5);
  game_state.random = PART(frame_18.local_18,4,4);
  person->speed = sVar3;
  if ((person->flags3 & 0x80000) != 0) {
    person->speed = sVar3 * 2;
  }
  configure_person_order(person);
  leave_building_for_order(person);
  if ((person->flags3 & 0x80) != 0) {
    if (person->vehicle != 0) {
      iVar6 = 0;
      uVar5 = (uint)person->immediate_order;
      if ((uVar5 != 0) || (uVar5 = (uint)person->orders[person->order_cursor], uVar5 != 0)) {
        iVar6 = uVar5 * 10 + 0x938830;
      }
      if (iVar6 != 0) {
        object = (T_object *)0x0;
        order_target_position(iVar6,&frame_18.local_10.height);
        if (((person->vehicle != 0) &&
            (poVar1 = object_by_id[person->vehicle], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          object = poVar1;
        }
        if (object != (T_object *)0x0) {
          angle = direction_between(&person->x,&frame_18.local_10.height);
          frame_18.local_8.x = person->x;
          frame_18.local_8.y = person->y;
          frame_18.local_8.height = person->height;
          move_by_angle(&frame_18.local_8,angle,0x300);
          cVar2 = standing_collision(&frame_18.local_8.x,'\0');
          if (cVar2 != '\0') {
            local_19 = find_vehicle_exit(object,(ushort *)&frame_18.local_18);
            frame_18.local_8.height = 0;
            frame_18.local_8.x = (ushort)frame_18.local_18;
            frame_18.local_8.y = PART(frame_18.local_18,2,2);
          }
          if (local_19 == '\0') goto LAB_00432487;
          PART(frame_18.local_18,0,2) = frame_18.local_8.x;
          PART(frame_18.local_18,2,2) = frame_18.local_8.y;
          launch_vehicle_person(object,person,&frame_18.local_18);
          frame_18.local_10.x = (ushort)frame_18.local_18;
          frame_18.local_10.y = PART(frame_18.local_18,2,2);
          move_point_out_of_building(person,&frame_18.local_10);
          set_person_anchor(person,&frame_18.local_10.x);
        }
        if (local_19 != '\0') {
          person->flags3 = person->flags3 & 0xffffff7f;
        }
        goto LAB_00432487;
      }
    }
    person->flags3 = person->flags3 & 0xffffff7f;
  }
LAB_00432487:
  if (((person->flags4 & 0x10000000) != 0) && ((person->flags2 & 0x100000) == 0)) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 0x21;
    init_object_state((T_object *)person);
  }
  return;
}
