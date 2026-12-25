#include "../original.h"

// 00439d30
/* WARNING: Removing unreachable block (ram,0x00439edb) */
/* WARNING: Removing unreachable block (ram,0x0043a05f) */
/* WARNING: Removing unreachable block (ram,0x0043a055) */
/* WARNING: Removing unreachable block (ram,0x0043a1ae) */
/* WARNING: Removing unreachable block (ram,0x00439ee5) */
/* Order 15: a Spy looks around, sets a building on fire and may lose his disguise */

byte step_spy_building_sabotage(T_person *person,int param_2)

{
  short *psVar1;
  T_building *pbVar2;
  bool bVar3;
  short sVar4;
  uint in_EAX;
  uint uVar5;
  int iVar6;
  uint uVar7;
  ushort uVar8;
  undefined1 uVar9;
  T_building *building;
  undefined2 local_12;
  struct __attribute__((packed)) { undefined8 local_10; T_position local_8; } frame_10;

  uVar7 = in_EAX & 0xffffff00;
  local_12 = CONCAT11((char)((ushort)*(undefined2 *)(param_2 + 8) >> 8),
                      (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8));
  building = (T_building *)0x0;
  uVar8 = (&game_state.cells[0].building)[((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2] & 0x3ff;
  uVar9 = 0;
  if (((uVar8 != 0) && (pbVar2 = (T_building *)object_by_id[uVar8], (pbVar2->flags2 & 1) == 0)) &&
     (pbVar2->class != 0)) {
    building = pbVar2;
  }
  if (building == (T_building *)0x0) {
    uVar9 = 1;
  }
  else {
    switch(person->substate) {
    case 0:
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        start_walking(person);
        building_sabotage_point(building,(T_position *)&frame_10.local_10);
        set_planned_person_destination(person,&frame_10.local_10);
        if ((person->flags4 & 0x10000000) != 0) {
          person->flags4 = person->flags4 & 0xefffffff;
          building_outside_point(building,(short *)&frame_10.local_10);
          set_planned_person_destination(person,&frame_10.local_10);
        }
      }
      uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar7 = (int)uVar5 >> 0x1f;
      uVar7 = (uVar5 ^ uVar7) - uVar7;
      if ((0xb < (int)uVar7) ||
         (uVar7 = (int)(short)person->goal_y - (int)(short)person->y, uVar5 = (int)uVar7 >> 0x1f,
         iVar6 = (uVar7 ^ uVar5) - uVar5, uVar7 = CONCAT31((int3)((uint)iVar6 >> 8),1), 0xb < iVar6)
         ) {
        uVar7 = uVar7 & 0xffffff00;
      }
      if ((char)uVar7 != '\0') {
        person->substate = 1;
        person->flags2 = person->flags2 | 0x40000000;
        return uVar7 & 0xffffff00;
      }
      break;
    case 1:
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        stop_person_movement(person);
        uVar7 = 1;
        person->timer = 10;
      }
      sVar4 = person->timer + -1;
      person->timer = sVar4;
      if (sVar4 < 1) {
        person->substate = 2;
        person->flags2 = person->flags2 | 0x40000000;
      }
      else if (((person->counter & 3) == 0) || ((char)uVar7 != '\0')) {
        building_inside_point(building,(short *)&frame_10.local_10);
        uVar7 = (uint)(ushort)((ushort)frame_10.local_10 - person->x);
        uVar5 = (uint)(ushort)(PART(frame_10.local_10,2,2) - person->y);
        if (0x7fff < uVar7) {
          uVar7 = uVar7 - 0x10000;
        }
        if (0x7fff < uVar5) {
          uVar5 = uVar5 - 0x10000;
        }
        uVar8 = calc_angle(uVar7,-uVar5);
        uVar8 = (uVar8 & 0x7ff) + 0x155 + (-(ushort)((person->counter & 4) == 0) & 0xfd56) & 0x7ff;
        if ((person->flags2 & 0x80) != 0) {
          person->turn_x = uVar8;
        }
        person->heading = uVar8;
        if ((person->flags2 & 0x8000) == 0) {
          person->angle = uVar8;
        }
        else {
          person->angle = uVar8 + 0x400 & 0x7ff;
        }
        release_route((T_object *)person);
        person->turn_x = uVar8;
        uVar7 = person->flags2;
        person->flags2 = uVar7 | 0x80;
        person->flags2 = uVar7 | 0x1080;
      }
      iVar6 = copied_tribe_person_nearby((T_object *)person);
      uVar7 = 0;
      if (iVar6 != 0) {
        uVar7 = drop_spy_disguise(person);
        return uVar7 & 0xffffff00;
      }
      break;
    case 2:
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        face_building_inside((T_object *)person,building);
        set_person_animation(person,0x65);
        person->frame = 0;
        person->frame_time = 1;
        person->timer =
             (draw_types[person->draw_type].step + 1) *
             (ushort)vstart_related[(short)person->sprite].frame_count;
      }
      sVar4 = person->timer + -1;
      person->timer = sVar4;
      if (sVar4 < 1) {
        building_inside_point(building,(short *)&frame_10.local_10);
        uVar7 = (uint)(ushort)((ushort)frame_10.local_10 - person->x);
        uVar5 = (uint)(ushort)(PART(frame_10.local_10,2,2) - person->y);
        if (0x7fff < uVar7) {
          uVar7 = uVar7 - 0x10000;
        }
        if (0x7fff < uVar5) {
          uVar5 = uVar5 - 0x10000;
        }
        uVar8 = calc_angle(uVar7,-uVar5);
        frame_10.local_8.height = person->height;
        frame_10.local_8.x = person->x;
        frame_10.local_8.y = person->y;
        move_by_angle(&frame_10.local_8,uVar8 & 0x7ff,0x50);
        create_object(7,0x1d,person->tribe,&frame_10.local_8);
        play_sound(person,0x36,0);
        person->substate = 3;
        person->flags2 = person->flags2 | 0x40000000;
      }
      iVar6 = copied_tribe_person_nearby((T_object *)person);
      uVar7 = 0;
      if (iVar6 != 0) {
        uVar7 = drop_spy_disguise(person);
        return uVar7 & 0xffffff00;
      }
      break;
    case 3:
      uVar7 = person->flags2;
      if ((uVar7 & 0x40000000) != 0) {
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->timer = 8;
        person->animation_mode = 0;
        uVar7 = uVar7 & 0xbfffffff;
        person->flags2 = uVar7;
      }
      bVar3 = false;
      uVar8 = person->assignment;
      uVar7 = CONCAT22((short)(uVar7 >> 0x10),uVar8);
      if ((uVar8 & 0x10) != 0) {
        person->assignment = uVar8 & 0xffef;
        start_walking(person);
        uVar8 = person->heading;
        release_route((T_object *)person);
        person->turn_x = uVar8 + 0x400 & 0x7ff;
        uVar7 = person->flags2;
        person->flags2 = uVar7 | 0x80;
        uVar7 = uVar7 | 0x1080;
        person->flags2 = uVar7;
      }
      person->flags2 = person->flags2 | 0x8000;
      psVar1 = &person->timer;
      *psVar1 = *psVar1 + -1;
      if (*psVar1 == 0) {
        stop_person_movement(person);
        uVar8 = person->heading;
        uVar5 = person->flags2;
        uVar7 = uVar5 & 0xffff7fff;
        person->flags2 = uVar7;
        if ((uVar5 & 0x80) != 0) {
          person->turn_x = uVar8;
        }
        person->heading = uVar8;
        bVar3 = true;
        person->angle = uVar8;
      }
      if (bVar3) {
        face_building_inside((T_object *)person,building);
        uVar7 = ignite_building(building,person->tribe);
        person->substate = 4;
        person->flags2 = person->flags2 | 0x40000000;
        return uVar7 & 0xffffff00;
      }
      break;
    case 4:
      uVar7 = person->flags2;
      if ((uVar7 & 0x40000000) != 0) {
        person->timer = 0x18;
        person->flags2 = uVar7 & 0xbfffffff;
        stop_person_movement(person);
        face_building_inside((T_object *)person,building);
        if (((game_state.tribes[person->tribe].player_type != 1) &&
            (uVar7 = game_state.random * 0x24a1 + 0x24df,
            game_state.random = uVar7 >> 0xd | uVar7 * 0x80000, PART(frame_10.local_10,4,4) = game_state.random,
            game_state.random % 100 <
            (uint)game_state.computer_attributes[game_state.tribes[building->tribe].index][0x28]))
           && (((byte)session_flags & 8) == 0)) {
          drop_spy_disguise(person);
        }
        uVar7 = lose_invisibility((T_object *)person);
      }
      sVar4 = person->timer + -1;
      uVar7 = CONCAT22((short)(uVar7 >> 0x10),sVar4);
      person->timer = sVar4;
      if (sVar4 < 1) {
        return CONCAT31((int3)(uVar7 >> 8),1);
      }
    }
  }
  return CONCAT31((int3)(uVar7 >> 8),uVar9);
}
