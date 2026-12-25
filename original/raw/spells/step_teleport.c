#include "../original.h"

// 00515180
/* Teleport: after 8 to 12 turns move the Shaman here, out of any building or vehicle */

void step_teleport(T_object *param_1)

{
  ushort uVar1;
  T_person *person;
  T_object *poVar2;
  T_vehicle *vehicle;
  bool bVar3;
  short sVar4;
  uint uVar5;
  int iVar6;
  uint uVar7;
  byte bVar8;
  int iVar9;
  ushort *puVar10;
  ushort local_2a;
  undefined2 local_28;
  undefined2 local_26;
  struct __attribute__((packed)) { uint local_24; uint local_20; uint local_1c; sbyte local_18; char gap_14[3]; int local_14; T_position local_10; char gap_6[4]; ushort local_6; char tail[4]; } frame_24;

  bVar3 = false;
  sVar4 = *(short *)&param_1->field_0x6c + 1;
  *(short *)&param_1->field_0x6c = sVar4;
  switch(sVar4) {
  case 1:
    create_object(7,0x48,param_1->tribe,(T_position *)&param_1->x);
    break;
  case 8:
    if (0x333 < param_1->height) {
LAB_005151f4:
      bVar3 = true;
    }
    break;
  case 9:
    if (0x267 < param_1->height) goto LAB_005151f4;
    break;
  case 10:
    if (0x19b < param_1->height) goto LAB_005151f4;
    break;
  case 0xb:
    if (0xcf < param_1->height) goto LAB_005151f4;
    break;
  case 0xc:
    if (-1 < param_1->height) goto LAB_005151f4;
  }
  if (!bVar3) {
    return;
  }
  person = game_state.tribes[param_1->tribe].shaman;
  if (person == (T_person *)0x0) goto LAB_0051560a;
  frame_24.local_14 = 9;
  uVar1 = person->x;
  frame_24.local_6 = person->y & 0xfe00;
  do {
    iVar9 = 9;
    do {
      uVar5 = game_state.random * 0x24a1 + 0x24df;
      uVar7 = uVar5 >> 0xd;
      frame_24.local_1c = uVar7 | uVar5 * 0x80000;
      frame_24.local_10.x = ((ushort)uVar7 & 0x1ff) + (uVar1 & 0xfe00);
      uVar5 = frame_24.local_1c * 0x24a1 + 0x24df;
      uVar7 = uVar5 >> 0xd;
      game_state.random = uVar7 | uVar5 * 0x80000;
      frame_24.local_10.y = ((ushort)uVar7 & 0x1ff) + frame_24.local_6;
      frame_24.local_20 = game_state.random;
      iVar6 = calc_point_height(frame_24.local_10.x,frame_24.local_10.y);
      frame_24.local_10.height = (short)iVar6;
      create_object(7,3,param_1->tribe,&frame_24.local_10);
      iVar9 = iVar9 + -1;
    } while (iVar9 != 0);
    frame_24.local_14 = frame_24.local_14 + -1;
  } while (frame_24.local_14 != 0);
  if ((person->vehicle != 0) && (poVar2 = object_by_id[person->vehicle], poVar2 != (T_object *)0x0)) {
    person->vehicle = 0;
    person->flags4 = person->flags4 & 0xfdffffff;
    person_vehicle_event(person,'\x01');
    iVar9 = 0;
    poVar2->field_0x9e = poVar2->field_0x9e + -1;
    if (0 < unit_type_array_vehicle[poVar2->model].seats) {
      puVar10 = (ushort *)&poVar2->field_0x7a;
      do {
        if (*puVar10 == person->id) break;
        puVar10 = puVar10 + 1;
        iVar9 = iVar9 + 1;
      } while (iVar9 < unit_type_array_vehicle[poVar2->model].seats);
    }
    *(undefined2 *)(&poVar2->field_0x7a + iVar9 * 2) = 0;
    *(uint *)&poVar2->field_0x92 = *(uint *)&poVar2->field_0x92 | 2;
    poVar2->field_0xa0 = 2;
    poVar2->field_0xa1 = person->tribe;
    if ((poVar2->field_0x9e != '\0') && (iVar9 == 0)) {
      fill_driver_seat(poVar2);
    }
  }
  if ((person->flags2 & 0x800000) != 0) {
    local_26 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    leave_building_slot(object_by_id
                        [(&game_state.cells[0].building)
                         [((local_26 & 0xfe) * 2 | local_26 & 0xfe00) * 2] & 0x3ff],(int)person);
  }
  if ((person->flags2 & 0x20000) != 0) {
    move_object((T_object *)person,(T_position *)&param_1->x);
  }
  PART(frame_24.local_24,0,2) = param_1->x;
  PART(frame_24.local_24,2,2) = param_1->y;
  local_28 = CONCAT11((char)((ushort)PART(frame_24.local_24,2,2) >> 8),(char)((ushort)(undefined2)frame_24.local_24 >> 8))
  ;
  uVar7 = (local_28 & 0xfe) * 2 | local_28 & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff],
               (short *)&frame_24.local_24);
  }
  person->anchor_x = (undefined2)frame_24.local_24;
  person->anchor_y = PART(frame_24.local_24,2,2);
  person->anchor_x = ((ushort)frame_24.local_24 & 0xfe00) + 0x100;
  person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
  person->resting_slot = person->resting_slot & 0xf0;
  person->resting_slot = 0;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar8 = person->model;
LAB_005154ce:
    bVar8 = person_types[bVar8].default_state;
  }
  else {
    bVar8 = person->model;
    if (bVar8 != 7) goto LAB_005154ce;
    bVar8 = 0x27;
  }
  if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = bVar8;
    init_object_state((T_object *)person);
  }
  stop_person_movement(person);
  set_direct_person_destination(person,(uint *)&param_1->x);
  uVar1 = person->heading;
  release_route((T_object *)person);
  uVar7 = person->flags2;
  person->flags2 = uVar7 | 0x80;
  person->flags2 = uVar7 | 0x1080;
  person->turn_x = uVar1;
  local_2a = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
  for (vehicle = (T_vehicle *)
                 object_by_id
                 [(short)(&game_state.cells[0].first_object)
                         [((local_2a & 0xfe) * 2 | local_2a & 0xfe00) * 2]];
      vehicle != (T_vehicle *)0x0; vehicle = (T_vehicle *)object_by_id[vehicle->cell_next]) {
    if (vehicle->class == 4) {
      bVar3 = false;
      if (vehicle->passenger_count == 0) {
        bVar3 = true;
        goto LAB_005155fc;
      }
      iVar9 = 0;
      frame_24.local_18 = unit_type_array_vehicle[vehicle->model].seats;
      if (frame_24.local_18 < 1) goto LAB_005155fc;
      puVar10 = vehicle->seats;
      goto LAB_005155cd;
    }
  }
LAB_0051560a:
  remove_object(param_1);
  return;
  while( true ) {
    if ((object_by_id[*puVar10] != (T_object *)0x0) &&
       (person->tribe == object_by_id[*puVar10]->tribe)) {
      bVar3 = true;
    }
    puVar10 = puVar10 + 1;
    iVar9 = iVar9 + 1;
    if (frame_24.local_18 <= iVar9) break;
LAB_005155cd:
    if (bVar3) goto LAB_00515600;
  }
LAB_005155fc:
  if (bVar3) {
LAB_00515600:
    board_vehicle(person,vehicle);
  }
  goto LAB_0051560a;
}
