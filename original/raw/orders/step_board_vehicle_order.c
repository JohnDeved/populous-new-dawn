#include "../original.h"

// 00435160
/* WARNING: Removing unreachable block (ram,0x004353b7) */
/* WARNING: Removing unreachable block (ram,0x004353c1) */
/* Order 22: walk to a boat or balloon and board it; also changes from one vehicle to another */

char step_board_vehicle_order(T_person *person,int param_2)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  undefined4 in_EAX;
  T_vehicle *pvVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  char cVar9;
  T_vehicle *vehicle;
  struct __attribute__((packed)) { T_object * local_14; undefined4 local_10; short local_c; } frame_14;
  struct __attribute__((packed)) { T_object * local_8; undefined4 local_4; } frame_8;

  cVar9 = '\0';
  vehicle = (T_vehicle *)0x0;
  uVar4 = person->target;
  pvVar5 = (T_vehicle *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar4);
  if (((uVar4 != 0) && (pvVar5 = (T_vehicle *)object_by_id[uVar4], (pvVar5->flags2 & 1) == 0)) &&
     (pvVar5->class != 0)) {
    vehicle = pvVar5;
  }
  if (vehicle == (T_vehicle *)0x0) {
LAB_0043552b:
    cVar9 = '\x01';
  }
  else {
    uVar7 = CONCAT31((int3)((uint)pvVar5 >> 8),(char)(vehicle->y >> 8)) & 0xffff00fe;
    frame_14.local_10 = (T_object *)
               (CONCAT22(PART(frame_14.local_10,2,2),CONCAT11((char)uVar7,(char)(vehicle->x >> 8))) & 0xfffffffe)
    ;
    iVar6 = half_cell_distance_squared
                      (CONCAT22((short)(uVar7 >> 0x10),*(undefined2 *)(param_2 + 8)),frame_14.local_10);
    if (99 < iVar6) goto LAB_0043552b;
    if (((game_state.tribes[person->tribe].player_type != 1) && (person->vehicle != 0)) &&
       (object_by_id[person->vehicle]->model == vehicle->model)) {
      cVar9 = '\x01';
    }
    if (cVar9 != '\0') goto LAB_00435531;
    uVar4 = unit_type_array_vehicle[vehicle->model].flags;
    cVar3 = vehicle_can_board((int)vehicle,(T_object *)person);
    if (cVar3 == '\0') goto LAB_0043552b;
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      start_walking(person);
      if (((uVar4 & 1) == 0) || (cVar3 = standing_collision(&vehicle->x,'\x01'), cVar3 != '\0')) {
        find_vehicle_exit((T_object *)vehicle,(ushort *)&frame_8.local_4);
      }
      else {
        PART(frame_8.local_4,0,2) = vehicle->x;
        PART(frame_8.local_4,2,2) = vehicle->y;
      }
      set_planned_person_destination(person,&frame_8.local_4);
    }
    if ((uVar4 & 1) == 0) {
      uVar7 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar8 = (int)uVar7 >> 0x1f;
      if ((0x137 < (int)((uVar7 ^ uVar8) - uVar8)) ||
         (uVar7 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar7 >> 0x1f,
         0x137 < (int)((uVar7 ^ uVar8) - uVar8))) goto LAB_00435311;
LAB_0043530a:
      bVar2 = true;
    }
    else {
      iVar6 = *(short *)&unit_type_array_vehicle[vehicle->model].field_0x11 + 0x38;
      uVar7 = (int)(short)vehicle->x - (int)(short)person->x;
      uVar8 = (int)uVar7 >> 0x1f;
      if (((int)((uVar7 ^ uVar8) - uVar8) < iVar6) &&
         (uVar7 = (int)(short)vehicle->y - (int)(short)person->y, uVar8 = (int)uVar7 >> 0x1f,
         (int)((uVar7 ^ uVar8) - uVar8) < iVar6)) goto LAB_0043530a;
LAB_00435311:
      bVar2 = false;
    }
    if (person->vehicle != 0) {
      uVar4 = person->vehicle;
      if ((((int)(short)person->target != (uint)uVar4) &&
          (uVar7 = (int)(short)vehicle->x - (int)(short)person->x, uVar8 = (int)uVar7 >> 0x1f,
          (int)((uVar7 ^ uVar8) - uVar8) < 0x238)) &&
         (uVar7 = (int)(short)vehicle->y - (int)(short)person->y, uVar8 = (int)uVar7 >> 0x1f,
         (int)((uVar7 ^ uVar8) - uVar8) < 0x238)) {
        frame_14.local_14 = (T_object *)0x0;
        if (((uVar4 != 0) && (poVar1 = object_by_id[uVar4], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          frame_14.local_14 = poVar1;
        }
        if (frame_14.local_14 != (T_object *)0x0) {
          uVar7 = (uint)(ushort)(vehicle->x - person->x);
          uVar8 = (uint)(ushort)(vehicle->y - person->y);
          if (0x7fff < uVar7) {
            uVar7 = uVar7 - 0x10000;
          }
          if (0x7fff < uVar8) {
            uVar8 = uVar8 - 0x10000;
          }
          uVar4 = calc_angle(uVar7,-uVar8);
          frame_14.local_10 = *(T_object **)&person->x;
          frame_14.local_c = person->height;
          move_by_angle((T_position *)&frame_14.local_10,uVar4 & 0x7ff,0x300);
          cVar3 = standing_collision((ushort *)&frame_14.local_10,'\0');
          if (cVar3 != '\0') {
            find_vehicle_exit(frame_14.local_14,(ushort *)&frame_8.local_8);
            frame_14.local_10 = frame_8.local_8;
            frame_14.local_c = 0;
          }
          frame_8.local_8 = frame_14.local_10;
          launch_vehicle_person(frame_14.local_14,person,&frame_8.local_8);
          frame_14.local_14 = frame_8.local_8;
          iVar6 = cell_at_point(&frame_14.local_14);
          if ((*(byte *)(iVar6 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_14.local_14);
          }
          set_person_anchor(person,(ushort *)&frame_14.local_14);
        }
        board_vehicle(person,vehicle);
        clear_following_boarding_orders(person,(T_object *)vehicle);
      }
    }
    if (((bVar2) && (person->vehicle == 0)) && (person->animation_turns == 0)) {
      board_vehicle(person,vehicle);
      clear_following_boarding_orders(person,(T_object *)vehicle);
    }
    if (((person->vehicle != 0) && ((int)(short)person->target == (uint)person->vehicle)) &&
       (person->animation_turns == 0)) goto LAB_0043552b;
  }
  if (cVar9 == '\0') {
    return '\0';
  }
LAB_00435531:
  person->speed = 0;
  return cVar9;
}
