#include "../original.h"

// 004641d0
/* Fly a balloon, bring it to rest on a cell centre */

void step_moving_balloon(T_vehicle *vehicle)

{
  uint *puVar1;
  byte bVar2;
  T_person *ppVar3;
  char cVar4;
  char cVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  T_person *person;
  int iVar9;
  ushort *puVar10;
  int iVar11;

  iVar11 = 0;
  if (vehicle->collision_timer != 0) {
    vehicle->collision_timer = vehicle->collision_timer - 1;
  }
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
  iVar6 = choose_vehicle_driver(vehicle);
  if (iVar6 != 0) {
    iVar11 = (int)*(short *)(iVar6 + 0x5f);
  }
  cVar4 = '\0';
  if (iVar11 == 0) {
    if (vehicle->speed < 2) {
      vehicle->velocity_x = 0;
      puVar10 = &vehicle->x;
      vehicle->velocity_height = 0;
      vehicle->velocity_y = 0;
      if (((*puVar10 & 0xfe00) - (uint)*puVar10 == -0x100) &&
         ((vehicle->y & 0xfe00) - (uint)vehicle->y == -0x100)) {
        if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
          cVar4 = vehicle_can_float(vehicle,puVar10);
        }
        else {
          cVar4 = '\0';
          uVar7 = anchor_to_cell(puVar10);
          uVar8 = (uVar7 & 0xfe) * 2 | uVar7 & 0xfe00;
          puVar1 = &game_state.cells[0].flags + uVar8;
          if (((((*puVar1 & 0x204) == 0) &&
               (cVar5 = vehicle_cell_free(uVar7,vehicle), cVar5 != '\0')) &&
              (((vehicle != (T_vehicle *)0x0 && (vehicle->passenger_count != 0)) ||
               ((terrain_categories[(&game_state.cells[0].category)[uVar8 * 4] & 0xf].kind & 0x3d)
                != 0)))) && ((*puVar1 & 2) == 0)) {
            cVar4 = '\x01';
          }
        }
      }
      if (cVar4 == '\0') {
        slide_to_landing(vehicle,0xc);
      }
      else {
        vehicle->speed = 0;
        stop_object_sound(0x4e,vehicle);
        bVar2 = unit_type_array_vehicle[vehicle->model].rest_state;
        if ((vehicle->flags2 & 0x100000) == 0) {
          empty_unit_function(vehicle);
          vehicle->state = bVar2;
          init_object_state((T_object *)vehicle);
        }
      }
      goto LAB_00464462;
    }
    iVar9 = (int)unit_type_array_vehicle[vehicle->model].seats;
    if ((vehicle->passenger_count != 0) && (0 < iVar9)) {
      puVar10 = vehicle->seats;
      do {
        person = (T_person *)0x0;
        if (((*puVar10 != 0) &&
            (ppVar3 = (T_person *)object_by_id[*puVar10], (ppVar3->flags2 & 1) == 0)) &&
           (ppVar3->class != 0)) {
          person = ppVar3;
        }
        if (person != (T_person *)0x0) {
          refresh_person_animation(person);
        }
        puVar10 = puVar10 + 1;
        iVar9 = iVar9 + -1;
      } while (iVar9 != 0);
    }
  }
  update_vehicle_speed((T_person *)vehicle,iVar6,iVar11);
  step_balloon_physics(vehicle);
  if (iVar11 != 0) {
    arrive_with_vehicle(vehicle,iVar6);
  }
  if ((vehicle->flags4 & 0x10) == 0) {
    play_sound(vehicle,0x4e,0x40);
  }
LAB_00464462:
  move_passengers(vehicle);
  return;
}
