#include "../original.h"

// 004657d0
/* Put a person into the first free seat */

undefined1 board_vehicle(T_person *person,T_vehicle *vehicle)

{
  bool bVar1;
  sbyte sVar2;
  T_person *ppVar3;
  uint uVar4;
  ushort *puVar5;
  uint uVar6;
  int iVar7;
  undefined1 local_5;
  byte local_4;

  bVar1 = false;
  local_5 = 0;
  iVar7 = 0;
  if (0 < unit_type_array_vehicle[vehicle->model].seats) {
    puVar5 = vehicle->seats;
    do {
      if (*puVar5 == 0) {
        bVar1 = true;
        break;
      }
      puVar5 = puVar5 + 1;
      iVar7 = iVar7 + 1;
    } while (iVar7 < unit_type_array_vehicle[vehicle->model].seats);
  }
  if (bVar1) {
    local_5 = 1;
    vehicle->navigation_flags = vehicle->navigation_flags & 0xfffffdff;
    if (person->cargo == 0) {
      local_4 = *(byte *)(person_animation_rows + person->model + 0x3f);
      set_person_animation(person,(ushort)local_4);
      person->frame = 0;
      person->frame_time = (short)draw_types[person->draw_type].frame_count;
    }
    else {
      local_4 = *(byte *)(person_animation_rows + person->model + 0x24);
      set_person_animation(person,(ushort)local_4);
    }
    *(byte *)&person->assignment = (byte)person->assignment | 0x80;
    person->animation_turns =
         vstart_related[(short)person_animations[(uint)local_4 * 2]].frame_count *
         (draw_types[person->draw_type].step + 1);
    person->flags4 = person->flags4 | 0x400;
    person->vehicle = vehicle->id;
    person_vehicle_event(person,'\0');
    if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
      person->flags4 = person->flags4 & 0xfdffffff;
    }
    else {
      person->flags4 = person->flags4 | 0x2000000;
    }
    vehicle->seats[iVar7] = person->id;
    vehicle->navigation_flags = vehicle->navigation_flags | 2;
    vehicle->hold_timer = 7;
    vehicle->passenger_count = vehicle->passenger_count + 1;
    vehicle->crew_tribe = person->tribe;
    if (person->model == 5) {
      sVar2 = copied_tribe(person);
    }
    else {
      sVar2 = person->tribe;
    }
    vehicle->tribe = sVar2;
    person->flags4 = person->flags4 & 0xefffffff;
    if ((iVar7 != 0) && (ppVar3 = (T_person *)fill_driver_seat(vehicle), ppVar3 != person)) {
      if ((person->route != 0) &&
         (((ppVar3->route != person->route &&
           (uVar4 = (int)(short)ppVar3->goal_x - (int)(short)person->goal_x,
           uVar6 = (int)uVar4 >> 0x1f, (int)((uVar4 ^ uVar6) - uVar6) < 0x1b8)) &&
          (uVar4 = (int)(short)ppVar3->goal_y - (int)(short)person->goal_y,
          uVar6 = (int)uVar4 >> 0x1f, (int)((uVar4 ^ uVar6) - uVar6) < 0x1b8)))) {
        release_route((T_object *)person);
        attach_route((T_object *)person,ppVar3->route);
        person->route_step = ppVar3->route_step;
      }
    }
  }
  return local_5;
}
