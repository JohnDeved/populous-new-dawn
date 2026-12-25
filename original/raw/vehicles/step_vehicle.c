#include "../original.h"

// 00463780
/* Per-turn vehicle work: run its state, dip, age and bob */

void step_vehicle(T_vehicle *vehicle)

{
  char cVar1;
  byte bVar2;
  int iVar3;
  T_object *poVar4;
  uint uVar5;
  int iVar6;
  ushort *puVar7;
  short sVar8;
  ushort local_4;
  short local_2;

  if ((vehicle->flags3 & 0x200) == 0) {
    local_4 = vehicle->angle;
    local_2 = vehicle->height;
  }
  if (vehicle->field_0xa3 != '\0') {
    vehicle->field_0xa3 = vehicle->field_0xa3 + -1;
  }
  step_vehicle_push(vehicle);
  iVar3 = vehicle->state - 1;
  switch(iVar3) {
  case 0:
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
    step_resting_vehicle(vehicle);
    settle_resting_vehicle((T_object *)vehicle);
    break;
  case 1:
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
    step_resting_vehicle(vehicle);
    settle_resting_vehicle((T_object *)vehicle);
    break;
  case 2:
    step_moving_boat(vehicle);
    break;
  case 3:
    step_moving_balloon(vehicle);
    break;
  case 4:
    cVar1 = terrain_supports_person(&vehicle->x);
    if (cVar1 == '\0') {
      if (vehicle->pitch < 0x18e) {
        vehicle->pitch = vehicle->pitch + 8;
      }
      sVar8 = vehicle->height + -8;
      vehicle->height = sVar8;
      if (sVar8 < -0xbf) {
        delete_object(vehicle);
      }
    }
    else {
      collapse_building_faces
                (vehicle,0,0,0xffffffff,0,(vehicle->navigation_flags & 0x400000) != 0,0xffffffff,
                 0xffffffff,0);
      poVar4 = create_object(7,1,vehicle->tribe,(T_position *)&vehicle->x);
      if (poVar4 != (T_object *)0x0) {
        set_blast_parameters(poVar4,3,2,5,0x62,0x8c,1,0);
      }
      delete_object(vehicle);
      if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
        play_sound(poVar4,0x4d,0);
      }
      else {
        play_sound(poVar4,0x4c,0);
      }
    }
    break;
  case 5:
    sVar8 = vehicle->height + 0x50;
    vehicle->height = sVar8;
    if (0x3ff < sVar8) {
      collapse_building_faces
                (vehicle,0,0,0xffffffff,0,
                 CONCAT31((int3)(CONCAT22((short)((uint)iVar3 >> 0x10),sVar8) >> 8),
                          (vehicle->navigation_flags & 0x400000) != 0),0xffffffff,0xffffffff,0);
      poVar4 = create_object(7,1,vehicle->tribe,(T_position *)&vehicle->x);
      if (poVar4 != (T_object *)0x0) {
        set_blast_parameters(poVar4,3,2,5,0x62,0x8c,1,0);
      }
      delete_object(vehicle);
      if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
        play_sound(poVar4,0x4d,0);
      }
      else {
        play_sound(poVar4,0x4c,0);
      }
    }
    break;
  case 6:
    step_stranded_vehicle((T_building_plan *)vehicle);
    break;
  case 7:
    step_grounded_boat(vehicle);
    break;
  case 8:
    step_tumbling_vehicle((T_building *)vehicle);
  }
  dip_vehicle((T_object *)vehicle);
  age_vehicle(vehicle);
  if (((vehicle->navigation_flags & 0x10000) == 0) &&
     ((unit_type_array_vehicle[vehicle->model].flags & 1) != 0)) {
    bVar2 = vehicle->counter & 0xf;
    uVar5 = (uint)bVar2;
    if (8 < bVar2) {
      uVar5 = 0x10 - uVar5;
    }
    sVar8 = (short)(uVar5 * 0x80 + ((int)(uVar5 * 0x80) >> 0x1f & 0xffU) >> 8);
    if ((vehicle->counter & 0x10) != 0) {
      sVar8 = -sVar8;
    }
    vehicle->height = vehicle->height + sVar8;
    puVar7 = vehicle->seats;
    iVar3 = (int)unit_type_array_vehicle[vehicle->model].seats;
    if (0 < iVar3) {
      do {
        iVar6 = live_object(*puVar7);
        if (iVar6 != 0) {
          *(short *)(iVar6 + 0x41) = *(short *)(iVar6 + 0x41) + sVar8;
        }
        puVar7 = puVar7 + 1;
        iVar3 = iVar3 + -1;
      } while (iVar3 != 0);
    }
  }
  uVar5 = vehicle->flags2;
  vehicle->flags2 = uVar5 & 0xfffffffb;
  vehicle->flags2 = uVar5 & 0xffffdffb;
  if ((vehicle->flags3 & 0x200) != 0) {
    return;
  }
  sVar8 = vehicle->angle - local_4;
  vehicle->angle_change = sVar8;
  if (sVar8 < 0x401) {
    if (-0x401 < sVar8) goto LAB_00463b61;
    sVar8 = sVar8 + 0x800;
  }
  else {
    sVar8 = sVar8 + -0x800;
  }
  vehicle->angle_change = sVar8;
LAB_00463b61:
  vehicle->velocity_height = vehicle->height - local_2;
  return;
}
