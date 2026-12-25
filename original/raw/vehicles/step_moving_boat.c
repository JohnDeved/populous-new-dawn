#include "../original.h"

// 00463f20
/* Drive a boat, bring it to rest on a cell centre */

void step_moving_boat(T_vehicle *vehicle)

{
  uint *puVar1;
  T_person *ppVar2;
  bool bVar3;
  byte bVar4;
  char cVar5;
  char cVar6;
  int iVar7;
  uint uVar8;
  uint uVar9;
  T_person *person;
  ushort *puVar10;
  int iVar11;
  int local_4;

  bVar3 = false;
  local_4 = 0;
  if ((vehicle->flags2 & 4) != 0) {
    vehicle->navigation_flags = vehicle->navigation_flags | 0x8000;
  }
  if ((vehicle->navigation_flags & 0x8000) != 0) {
    vehicle->navigation_flags = vehicle->navigation_flags & 0xffff7fff;
    if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
      step_boat_physics((T_object *)vehicle);
    }
    else {
      adjust_balloon_height((T_object *)vehicle);
    }
    vehicle->navigation_flags = vehicle->navigation_flags | 2;
  }
  if (vehicle->hold_timer != 0) {
    vehicle->hold_timer = vehicle->hold_timer + -1;
  }
  if ((vehicle->collision_timer != 0) &&
     (bVar4 = vehicle->collision_timer - 1, vehicle->collision_timer = bVar4, bVar4 == 0)) {
    bVar3 = true;
  }
  iVar7 = choose_vehicle_driver(vehicle);
  if ((iVar7 != 0) && (local_4 = (int)*(short *)(iVar7 + 0x5f), bVar3)) {
    *(uint *)(iVar7 + 0xc) = *(uint *)(iVar7 + 0xc) | 0x80000000;
  }
  cVar5 = '\0';
  if ((local_4 == 0) && (vehicle->speed < 2)) {
    vehicle->velocity_x = 0;
    puVar10 = &vehicle->x;
    vehicle->velocity_height = 0;
    vehicle->velocity_y = 0;
    if (((*puVar10 & 0xfe00) - (uint)*puVar10 == -0x100) &&
       ((vehicle->y & 0xfe00) - (uint)vehicle->y == -0x100)) {
      if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
        cVar5 = vehicle_can_float(vehicle,puVar10);
      }
      else {
        cVar5 = '\0';
        uVar8 = anchor_to_cell(puVar10);
        uVar9 = (uVar8 & 0xfe) * 2 | uVar8 & 0xfe00;
        puVar1 = &game_state.cells[0].flags + uVar9;
        if ((*puVar1 & 0x204) == 0) {
          cVar6 = vehicle_cell_free(uVar8,vehicle);
          if ((cVar6 != '\0') &&
             ((((vehicle != (T_vehicle *)0x0 && (vehicle->passenger_count != 0)) ||
               ((terrain_categories[(&game_state.cells[0].category)[uVar9 * 4] & 0xf].kind & 0x3d)
                != 0)) && ((*puVar1 & 2) == 0)))) {
            cVar5 = '\x01';
          }
        }
      }
    }
    if (cVar5 == '\0') {
      slide_to_landing(vehicle,0xc);
    }
    else {
      vehicle->speed = 0;
      stop_object_sound(0x4f,vehicle);
      bVar4 = unit_type_array_vehicle[vehicle->model].rest_state;
      if ((vehicle->flags2 & 0x100000) == 0) {
        empty_unit_function(vehicle);
        vehicle->state = bVar4;
        init_object_state((T_object *)vehicle);
      }
    }
  }
  else {
    if ((local_4 == 0) &&
       ((iVar11 = (int)unit_type_array_vehicle[vehicle->model].seats, vehicle->passenger_count != 0
        && (0 < iVar11)))) {
      puVar10 = vehicle->seats;
      do {
        person = (T_person *)0x0;
        if (((*puVar10 != 0) &&
            (ppVar2 = (T_person *)object_by_id[*puVar10], (ppVar2->flags2 & 1) == 0)) &&
           (ppVar2->class != 0)) {
          person = ppVar2;
        }
        if (person != (T_person *)0x0) {
          refresh_person_animation(person);
        }
        puVar10 = puVar10 + 1;
        iVar11 = iVar11 + -1;
      } while (iVar11 != 0);
    }
    update_vehicle_speed((T_person *)vehicle,iVar7,local_4);
    step_boat_physics((T_object *)vehicle);
    if ((vehicle->flags4 & 0x10) == 0) {
      play_sound(vehicle,0x4f,0x40);
    }
  }
  move_passengers(vehicle);
  return;
}
