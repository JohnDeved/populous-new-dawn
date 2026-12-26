#include "../original.h"

// 00463370
/* Start the vehicle's current state; the breaking states throw everyone out */

void init_vehicle_state(T_vehicle *vehicle)

{
  byte bVar1;
  uint uVar2;
  ushort uVar3;
  uint uVar4;
  T_person *ppVar5;
  ushort *puVar6;
  int iVar7;
  struct __attribute__((packed)) { undefined4 local_8; ushort local_4[2]; } frame_8;

  uVar3 = vehicle->render_flags;
  uVar2 = vehicle->navigation_flags;
  vehicle->render_flags = uVar3 | 0x20;
  uVar4 = vehicle->flags3 & 0xffdfffff;
  vehicle->navigation_flags = uVar2 & 0xfffeffff;
  vehicle->flags3 = uVar4;
  switch(vehicle->state) {
  case 1:
    vehicle->render_flags = uVar3 | 0x20;
    vehicle->speed = 0;
    vehicle->navigation_flags = uVar2 & 0xfffefffe;
    vehicle->navigation_flags = uVar2 & 0xfffefefe;
    vehicle->collision_timer = 0;
    vehicle->navigation_flags = uVar2 & 0xfffefefe | 0x4000;
    raise_vehicle_to_ground(&vehicle->x);
    refresh_passenger_poses(vehicle);
    vehicle->velocity_x = 0;
    vehicle->velocity_height = 0;
    vehicle->velocity_y = 0;
    break;
  case 2:
    vehicle->speed = 0;
    vehicle->collision_timer = 0;
    iVar7 = calc_point_height(vehicle->x,vehicle->y);
    vehicle->height = unit_type_array_vehicle[vehicle->model].height + (short)iVar7;
    refresh_passenger_poses(vehicle);
    vehicle->velocity_x = 0;
    vehicle->velocity_height = 0;
    vehicle->velocity_y = 0;
    break;
  case 3:
    vehicle->render_flags = uVar3 | 0x20;
    vehicle->navigation_flags = uVar2 & 0xfffefffe;
    vehicle->avoid_turn = 0;
    vehicle->navigation_flags = uVar2 & 0xfffefefe;
    if ((uVar2 & 0x80) == 0) {
      uVar3 = vehicle->angle + 0x400 & 0x7ff;
    }
    else {
      uVar3 = vehicle->angle;
      vehicle->navigation_flags = uVar2 & 0xfffefe7e;
    }
    vehicle->heading = uVar3;
    raise_vehicle_to_ground(&vehicle->x);
    refresh_passenger_poses(vehicle);
    break;
  case 4:
    vehicle->render_flags = uVar3 | 0x20;
    vehicle->heading = vehicle->angle;
    iVar7 = (int)unit_type_array_vehicle[vehicle->model].seats;
    if ((vehicle->passenger_count != 0) && (0 < iVar7)) {
      puVar6 = vehicle->seats;
      do {
        ppVar5 = (T_person *)live_object(*puVar6);
        if (ppVar5 != (T_person *)0x0) {
          refresh_person_animation(ppVar5);
        }
        puVar6 = puVar6 + 1;
        iVar7 = iVar7 + -1;
      } while (iVar7 != 0);
    }
    break;
  case 5:
    vehicle->render_flags = uVar3 & 0xffdf;
    vehicle->flags3 = uVar4 | 0x200000;
    vehicle->speed = 0;
    find_vehicle_exit((T_object *)vehicle,frame_8.local_4);
    bVar1 = vehicle->passenger_count;
    while (bVar1 != 0) {
      ppVar5 = (T_person *)launch_vehicle_person(vehicle,0,frame_8.local_4);
      if (ppVar5 != (T_person *)0x0) {
        PART(frame_8.local_8,0,2) = ppVar5->x;
        PART(frame_8.local_8,2,2) = ppVar5->y;
        move_point_out_of_building(ppVar5,&frame_8.local_8);
        set_person_anchor(ppVar5,(ushort *)&frame_8.local_8);
        ppVar5->flags2 = ppVar5->flags2 | 0x10;
      }
      bVar1 = vehicle->passenger_count;
    }
    vehicle->navigation_flags = vehicle->navigation_flags | 0x10000;
    break;
  case 6:
    vehicle->speed = 0;
    find_vehicle_exit((T_object *)vehicle,frame_8.local_4);
    bVar1 = vehicle->passenger_count;
    while (bVar1 != 0) {
      ppVar5 = (T_person *)launch_vehicle_person(vehicle,0,frame_8.local_4);
      if (ppVar5 != (T_person *)0x0) {
        PART(frame_8.local_8,0,2) = ppVar5->x;
        PART(frame_8.local_8,2,2) = ppVar5->y;
        move_point_out_of_building(ppVar5,&frame_8.local_8);
        set_person_anchor(ppVar5,(ushort *)&frame_8.local_8);
        ppVar5->flags2 = ppVar5->flags2 | 0x10;
      }
      bVar1 = vehicle->passenger_count;
    }
    vehicle->navigation_flags = vehicle->navigation_flags | 0x10000;
    break;
  case 8:
    init_grounded_boat((T_building *)vehicle);
    break;
  case 9:
    vehicle->speed = 0;
    find_vehicle_exit((T_object *)vehicle,frame_8.local_4);
    bVar1 = vehicle->passenger_count;
    while (bVar1 != 0) {
      ppVar5 = (T_person *)launch_vehicle_person(vehicle,0,frame_8.local_4);
      if (ppVar5 != (T_person *)0x0) {
        PART(frame_8.local_8,0,2) = ppVar5->x;
        PART(frame_8.local_8,2,2) = ppVar5->y;
        move_point_out_of_building(ppVar5,&frame_8.local_8);
        set_person_anchor(ppVar5,(ushort *)&frame_8.local_8);
        ppVar5->flags2 = ppVar5->flags2 | 0x10;
      }
      bVar1 = vehicle->passenger_count;
    }
    uVar2 = vehicle->navigation_flags;
    vehicle->navigation_flags = uVar2 | 0x10000;
    vehicle->navigation_flags = uVar2 | 0x30000;
    uVar3 = unit_type_array_vehicle[vehicle->model].flags;
    vehicle->hold_timer = 10;
    if ((uVar3 & 1) != 0) {
      vehicle->hold_timer = 2;
    }
  }
  if ((((vehicle->model == 1) || (vehicle->model == 2)) && (vehicle->state != 3)) &&
     ((vehicle->flags4 & 0x10) != 0)) {
    stop_object_sound(0x4f,vehicle);
  }
  if (((vehicle->model == 3) || (vehicle->model == 4)) &&
     ((vehicle->state != 4 && ((vehicle->flags4 & 0x10) != 0)))) {
    stop_object_sound(0x4e,vehicle);
  }
  return;
}
