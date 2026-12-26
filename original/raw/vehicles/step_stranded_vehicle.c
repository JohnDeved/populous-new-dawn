#include "../original.h"

// 00464480
/* WARNING: Removing unreachable block (ram,0x00464643) */
/* WARNING: Removing unreachable block (ram,0x0046464d) */
/* State 7: drift slowly to a place where people can board */

void step_stranded_vehicle(T_building_plan *building_plan)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  byte bVar4;
  bool bVar5;
  char cVar6;
  short sVar7;
  ushort uVar8;
  uint uVar9;
  uint uVar10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar5 = false;
  if ((building_plan->flags2 & 4) != 0) {
    PART(uVar10,0,2) = building_plan->building;
    PART(uVar10,2,2) = building_plan->repair_wait;
    building_plan->building = (short)(uVar10 | 0x8000);
    building_plan->repair_wait = (short)((uVar10 | 0x8000) >> 0x10);
  }
  PART(uVar9,0,2) = building_plan->building;
  PART(uVar9,2,2) = building_plan->repair_wait;
  if ((uVar9 & 0x8000) != 0) {
    bVar4 = building_plan->model;
    building_plan->building = (short)(uVar9 & 0xffff7fff);
    building_plan->repair_wait = (short)((uVar9 & 0xffff7fff) >> 0x10);
    if ((unit_type_array_vehicle[bVar4].flags & 1) == 0) {
      step_boat_physics((T_object *)building_plan);
    }
    else {
      adjust_balloon_height((T_object *)building_plan);
    }
    PART(uVar2,0,2) = building_plan->building;
    PART(uVar2,2,2) = building_plan->repair_wait;
    building_plan->building = (short)(uVar2 | 2);
    building_plan->repair_wait = (short)((uVar2 | 2) >> 0x10);
  }
  if (*(short *)&building_plan->worker_count != 0) {
    *(short *)&building_plan->worker_count = *(short *)&building_plan->worker_count + -1;
  }
  if (building_plan->building_model == 0) {
    if (building_plan->substate == 0) {
      puVar1 = &building_plan->goal_x;
      if ((unit_type_array_vehicle[building_plan->model].flags & 1) == 0) {
        cVar6 = find_vehicle_landing
                          ((T_object *)building_plan,(uint *)&building_plan->x,(uint *)puVar1,0);
      }
      else {
        cVar6 = find_balloon_landing
                          ((T_vehicle *)building_plan,(uint *)&building_plan->x,(uint *)puVar1);
      }
      if (cVar6 == '\0') {
        building_plan->worker_count = 0x40;
        building_plan->shape = 0;
        uVar9 = game_state.random * 0x24a1 + 0x24df;
        uVar10 = uVar9 >> 0xd;
        game_state.random = uVar10 | uVar9 * 0x80000;
        frame_8.local_8.x = building_plan->x;
        frame_8.local_8.y = building_plan->y;
        frame_8.local_8.height = building_plan->height;
        move_by_angle(&frame_8.local_8,(ushort)uVar10 & 0x7ff,0x1000);
        *puVar1 = frame_8.local_8.x;
        building_plan->goal_y = frame_8.local_8.y;
      }
      else {
        building_plan->worker_count = 0x80;
        building_plan->shape = 0;
      }
      PART(uVar3,0,2) = building_plan->building;
      PART(uVar3,2,2) = building_plan->repair_wait;
      building_plan->building = (short)(uVar3 & 0xffffbfff);
      building_plan->repair_wait = (short)((uVar3 & 0xffffbfff) >> 0x10);
      building_plan->substate = 1;
      building_plan->flags2 = building_plan->flags2 | 0x40000000;
      goto LAB_004646d0;
    }
    if (building_plan->substate != 1) goto LAB_004646d0;
    if ((building_plan->flags2 & 0x40000000) != 0) {
      building_plan->speed = 8;
      building_plan->flags2 = building_plan->flags2 & 0xbfffffff;
    }
    sVar7 = *(short *)&building_plan->worker_count + -1;
    *(short *)&building_plan->worker_count = sVar7;
    if (sVar7 < 1) {
      building_plan->substate = 0;
      building_plan->flags2 = building_plan->flags2 | 0x40000000;
      goto LAB_004646d0;
    }
    uVar10 = (uint)(ushort)(building_plan->goal_x - building_plan->x);
    uVar9 = (uint)(ushort)(building_plan->goal_y - building_plan->y);
    if (0x7fff < uVar10) {
      uVar10 = uVar10 - 0x10000;
    }
    if (0x7fff < uVar9) {
      uVar9 = uVar9 - 0x10000;
    }
    uVar8 = calc_angle(uVar10,-uVar9);
    building_plan->heading = uVar8 & 0x7ff;
    coast_vehicle(building_plan);
    cVar6 = vehicle_boardable((T_object *)building_plan);
    if (((cVar6 == '\0') ||
        (uVar10 = (int)(short)building_plan->goal_x - (int)(short)building_plan->x,
        uVar9 = (int)uVar10 >> 0x1f, 0x4f < (int)((uVar10 ^ uVar9) - uVar9))) ||
       (uVar10 = (int)(short)building_plan->goal_y - (int)(short)building_plan->y,
       uVar9 = (int)uVar10 >> 0x1f, 0x4f < (int)((uVar10 ^ uVar9) - uVar9))) goto LAB_004646d0;
  }
  bVar5 = true;
LAB_004646d0:
  if ((bVar5) &&
     (bVar4 = unit_type_array_vehicle[building_plan->model].rest_state,
     (building_plan->flags2 & 0x100000) == 0)) {
    empty_unit_function(building_plan);
    building_plan->state = bVar4;
    init_object_state((T_object *)building_plan);
  }
  return;
}
