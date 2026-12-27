#include "../original.h"

// 004e6d00
/* WARNING: Removing unreachable block (ram,0x004e757f) */
/* WARNING: Removing unreachable block (ram,0x004e6e22) */
/* WARNING: Removing unreachable block (ram,0x004e6e2c) */
/* WARNING: Removing unreachable block (ram,0x004e7589) */
/* One turn of movement for an object: turning, walking, slope, collision, pushing, falling, route
    */

void step_physics(T_person *person)

{
  short *psVar1;
  short *psVar2;
  byte bVar3;
  short sVar4;
  ushort uVar5;
  ushort uVar6;
  char cVar7;
  ushort uVar8;
  short sVar9;
  short sVar10;
  uint uVar11;
  int iVar12;
  int iVar13;
  uint uVar14;
  uint uVar15;
  int iVar16;
  undefined4 uVar17;
  struct __attribute__((packed)) { T_position local_1c; char gap_14[2]; undefined4 local_14; short local_10; char gap_c[2]; uint local_c; short * local_8; int local_4; } frame_1c;

  frame_1c.local_c = frame_1c.local_c & 0xffffff00;
  if ((person->flags2 & 0x4000) != 0) {
    return;
  }
  uVar5 = person->x;
  uVar6 = person->y;
  PART(frame_1c.local_1c.x,0,1) = (undefined1)uVar5;
  PART(frame_1c.local_1c.x,1,1) = (byte)(uVar5 >> 8);
  PART(frame_1c.local_1c.y,0,1) = (undefined1)uVar6;
  PART(frame_1c.local_1c.y,1,1) = (byte)(uVar6 >> 8);
  frame_1c.local_1c.height = person->height;
  bVar3 = person->physics;
  uVar15 = frame_1c.local_14 >> 8;
  frame_1c.local_14 = frame_1c.local_14 & 0xffffff00;
  if ((person->flags2 & 0x2000) != 0) {
    frame_1c.local_14 = CONCAT31((int3)uVar15,1);
    limit_push_velocity(person,&person->push_x);
    uVar5 = CONCAT11(PART(frame_1c.local_1c.x,1,1),(undefined1)frame_1c.local_1c.x) + person->push_x;
    frame_1c.local_1c.height = frame_1c.local_1c.height + person->push_height;
    uVar6 = CONCAT11(PART(frame_1c.local_1c.y,1,1),(undefined1)frame_1c.local_1c.y) + person->push_y;
    person->push_height = person->push_height - movement_types[bVar3].sink_limit;
    if ((movement_types[bVar3].field_0x18 & 4) == 0) {
      frame_1c.local_1c.x = uVar5;
      frame_1c.local_1c.y = uVar6;
      bounce_off_obstacle((T_object *)person,&frame_1c.local_1c,'\0');
      uVar5 = frame_1c.local_1c.x;
      uVar6 = frame_1c.local_1c.y;
    }
  }
  if ((char)frame_1c.local_14 != '\0') {
    if ((person->flags2 & 2) == 0) {
      frame_1c.local_1c.x = uVar5;
      frame_1c.local_1c.y = uVar6;
      raise_vehicle_to_ground(&frame_1c.local_1c);
      uVar5 = frame_1c.local_1c.x;
      uVar6 = frame_1c.local_1c.y;
    }
    frame_1c.local_1c.x = uVar5;
    frame_1c.local_1c.y = uVar6;
    move_object((T_object *)person,&frame_1c.local_1c);
    uVar5 = frame_1c.local_1c.x;
    uVar6 = frame_1c.local_1c.y;
  }
  PART(frame_1c.local_1c.y,1,1) = (byte)(uVar6 >> 8);
  PART(frame_1c.local_1c.y,0,1) = (undefined1)uVar6;
  frame_1c.local_1c.x = uVar5;
  frame_1c.local_1c.y = uVar6;
  if ((person->flags2 & 0x80000) == 0) {
    frame_1c.local_c = 0;
    if ((person->counter & 3) == 0) {
      person->flags2 = person->flags2 | 0x1000;
    }
    uVar15 = person->flags2;
    if (((uVar15 & 0x1000) != 0) && ((uVar15 & 0x800) == 0)) {
      if ((uVar15 & 0x80) == 0) {
        PART(iVar12,0,2) = person->turn_to_x;
        PART(iVar12,2,2) = person->turn_to_y;
        if (iVar12 == CONCAT13(PART(frame_1c.local_1c.y,1,1),CONCAT12((undefined1)frame_1c.local_1c.y,uVar5))) {
          uVar8 = person->heading;
        }
        else {
          uVar15 = (uint)(ushort)(person->turn_to_x - person->x);
          uVar11 = (uint)(ushort)(person->turn_to_y - person->y);
          if (0x7fff < uVar15) {
            uVar15 = uVar15 - 0x10000;
          }
          if (0x7fff < uVar11) {
            uVar11 = uVar11 - 0x10000;
          }
          uVar8 = calc_angle(uVar15,-uVar11);
          uVar8 = uVar8 & 0x7ff;
          uVar5 = frame_1c.local_1c.x;
          uVar6 = frame_1c.local_1c.y;
        }
      }
      else {
        uVar8 = person->turn_to_x;
      }
      if (person->animation_turns == 0) {
        if ((person->flags2 & 0x200800) == 0) {
          iVar16 = (int)(short)uVar8 - (int)(short)person->heading;
          iVar12 = iVar16;
          if (iVar16 < 0) {
            iVar12 = -iVar16;
          }
          if (0x400 < iVar12) {
            iVar12 = 0x800 - iVar12;
          }
          PART(uVar15,0,2) = 0;
          if (iVar16 != 0) {
            iVar13 = iVar16;
            if (iVar16 < 0) {
              iVar13 = -iVar16;
            }
            if (0x400 < iVar13) {
              if (iVar16 < 0) {
                iVar16 = iVar16 + 0x800;
              }
              else {
                iVar16 = iVar16 + -0x800;
              }
            }
            PART(uVar15,0,2) = 1;
            if (iVar16 < 0) {
              PART(uVar15,0,2) = -1;
            }
          }
          frame_1c.local_14 = (uint)person->physics;
          PART(uVar15,2,2) = (short)iVar12;
          if (movement_types[frame_1c.local_14].turn_rate < (short)iVar12) {
            frame_1c.local_c = 1;
            PART(uVar15,2,2) = movement_types[frame_1c.local_14].turn_rate;
          }
          uVar8 = PART(uVar15,2,2) * (short)uVar15 + person->heading & 0x7ff;
        }
      }
      else {
        iVar16 = (int)(short)uVar8 - (int)(short)person->heading;
        iVar12 = iVar16;
        if (iVar16 < 0) {
          iVar12 = -iVar16;
        }
        if (0x400 < iVar12) {
          iVar12 = 0x800 - iVar12;
        }
        PART(uVar15,0,2) = 0;
        if (iVar16 != 0) {
          iVar13 = iVar16;
          if (iVar16 < 0) {
            iVar13 = -iVar16;
          }
          if (0x400 < iVar13) {
            if (iVar16 < 0) {
              iVar16 = iVar16 + 0x800;
            }
            else {
              iVar16 = iVar16 + -0x800;
            }
          }
          PART(uVar15,0,2) = 1;
          if (iVar16 < 0) {
            PART(uVar15,0,2) = -1;
          }
        }
        frame_1c.local_14 = (uint)(byte)person->animation_turns;
        uVar8 = (short)((int)(short)iVar12 / (int)frame_1c.local_14) * (short)uVar15 + person->heading;
      }
      person->heading = uVar8;
      if (frame_1c.local_c == 0) {
        person->flags2 = person->flags2 & 0xffffefff;
      }
    }
    if ((person->flags2 & 0x20) == 0) {
      uVar8 = person->heading;
      if ((person->flags2 & 0x8000) != 0) {
        uVar8 = uVar8 + 0x400 & 0x7ff;
      }
      person->angle = uVar8;
    }
    frame_1c.local_1c.x = uVar5;
    frame_1c.local_1c.y = uVar6;
    iVar12 = calc_point_height(uVar5,uVar6);
    if ((short)iVar12 < frame_1c.local_1c.height) {
      person->flags4 = person->flags4 | 0x400;
      if ((person->flags2 & 0x40000) == 0) {
        person->push_height = person->push_height - movement_types[bVar3].sink_limit;
      }
      PART(uVar15,0,2) = person->push_x;
      psVar1 = &person->push_y;
      iVar16 = (int)(short)uVar15;
      iVar13 = (int)*psVar1;
      iVar12 = iVar16;
      if (iVar16 < 0) {
        iVar12 = -iVar16;
      }
      if (iVar12 < 2) {
        PART(uVar15,0,2) = 0;
      }
      else if (iVar16 < 1) {
        PART(uVar15,0,2) = (short)uVar15 + 2;
      }
      else {
        PART(uVar15,0,2) = (short)uVar15 + -2;
      }
      person->push_x = (short)uVar15;
      iVar12 = iVar13;
      if (iVar13 < 0) {
        iVar12 = -iVar13;
      }
      if (iVar12 < 2) {
        *psVar1 = *psVar1 - *psVar1;
      }
      else if (iVar13 < 1) {
        *psVar1 = *psVar1 + 2;
      }
      else {
        *psVar1 = *psVar1 + -2;
      }
      PART(uVar15,0,2) = movement_types[person->physics].x;
      iVar12 = (int)(short)uVar15;
      PART(uVar15,2,2) = movement_types[person->physics].climb_limit;
      if ((int)person->push_x < -iVar12) {
        person->push_x = -(short)uVar15;
      }
      if (iVar12 < person->push_x) {
        person->push_x = (short)uVar15;
      }
      if ((int)*psVar1 < -iVar12) {
        *psVar1 = -(short)uVar15;
      }
      if (iVar12 < *psVar1) {
        *psVar1 = (short)uVar15;
      }
      psVar2 = &person->push_height;
      if ((int)*psVar2 < -(int)(short)PART(uVar15,2,2)) {
        *psVar2 = -PART(uVar15,2,2);
      }
      if ((int)(short)PART(uVar15,2,2) < (int)*psVar2) {
        *psVar2 = PART(uVar15,2,2);
      }
      frame_1c.local_1c.x = frame_1c.local_1c.x + person->push_x;
      frame_1c.local_1c.height = frame_1c.local_1c.height + *psVar2;
      frame_1c.local_1c.y = frame_1c.local_1c.y + *psVar1;
      bounce_off_obstacle((T_object *)person,&frame_1c.local_1c,'\x01');
      iVar12 = calc_point_height(frame_1c.local_1c.x,frame_1c.local_1c.y);
      if (frame_1c.local_1c.height <= (short)iVar12) {
        person->flags2 = person->flags2 | 0x1000;
        person->flags4 = person->flags4 & 0xfffffbff;
      }
    }
    else {
      if ((person->flags4 & 0x400) != 0) {
        create_object(7,3,person->tribe,&frame_1c.local_1c);
      }
      person->flags4 = person->flags4 & 0xfffffbff;
      frame_1c.local_14 = (uint)person->speed;
      if (((person->flags2 & 0x200) != 0) && ((person->flags2 & 0x80) == 0)) {
        cVar7 = positions_overlap((short *)&person->x,0x38,(short *)&person->turn_to_x,0x400);
        if (cVar7 != '\0') {
          iVar12 = calc_squared_distance_toroidal
                             ((T_position *)&person->turn_to_x,(T_position *)&person->x);
          iVar16 = (int)person->speed * (int)person->speed;
          if (iVar16 - iVar12 != 0 && iVar12 <= iVar16) {
            frame_1c.local_14 = isqrt(iVar12);
          }
        }
      }
      if (frame_1c.local_14 != 0) {
        psVar1 = &person->push_y;
        psVar2 = &person->push_height;
        step_obstacle_steering((T_object *)person);
        person->push_x = 0;
        *psVar1 = 0;
        if (*psVar2 < 0) {
          *psVar2 = 0;
        }
        ground_velocity(&person->push_x,&frame_1c.local_1c,frame_1c.local_14,(int)(short)person->heading);
        PART(uVar15,0,2) = movement_types[person->physics].x;
        iVar12 = (int)(short)uVar15;
        PART(uVar15,2,2) = movement_types[person->physics].climb_limit;
        if ((int)person->push_x < -iVar12) {
          PART(frame_1c.local_14,2,2) = (short)uVar15 >> 0xf;
          frame_1c.local_14 = CONCAT22(PART(frame_1c.local_14,2,2),-(short)uVar15);
          person->push_x = -(short)uVar15;
        }
        if (iVar12 < person->push_x) {
          person->push_x = (short)uVar15;
        }
        if ((int)*psVar1 < -iVar12) {
          *psVar1 = -(short)uVar15;
        }
        if (iVar12 < *psVar1) {
          *psVar1 = (short)uVar15;
        }
        if ((int)*psVar2 < -(int)(short)PART(uVar15,2,2)) {
          *psVar2 = -PART(uVar15,2,2);
        }
        if ((int)(short)PART(uVar15,2,2) < (int)*psVar2) {
          *psVar2 = PART(uVar15,2,2);
        }
        frame_1c.local_1c.x = frame_1c.local_1c.x + person->push_x;
        frame_1c.local_1c.height = frame_1c.local_1c.height + *psVar2;
        frame_1c.local_1c.y = frame_1c.local_1c.y + *psVar1;
        iVar12 = calc_point_height(frame_1c.local_1c.x,frame_1c.local_1c.y);
        frame_1c.local_1c.height = (short)iVar12;
        cVar7 = person_step_collision(person,&frame_1c.local_1c);
        if (cVar7 != '\0') {
          if (frame_1c.local_c == 0) {
            cVar7 = steer_around_obstacle((T_object *)person,&frame_1c.local_1c);
            if (cVar7 == '\0') {
              cVar7 = ground_not_walkable((T_position *)&person->x,(T_object *)person);
              if (cVar7 != '\0') {
                person->flags2 = person->flags2 | 0x80000;
              }
            }
          }
          else {
            uVar5 = person->x;
            PART(frame_1c.local_1c.x,0,1) = (undefined1)uVar5;
            PART(frame_1c.local_1c.x,1,1) = (byte)(uVar5 >> 8);
            uVar5 = person->y;
            PART(frame_1c.local_1c.y,0,1) = (undefined1)uVar5;
            PART(frame_1c.local_1c.y,1,1) = (byte)(uVar5 >> 8);
            iVar12 = calc_point_height((ushort)*(undefined3 *)&person->x,uVar5);
            frame_1c.local_1c.height = (short)iVar12;
          }
        }
      }
    }
    goto LAB_004e76d8;
  }
  iVar12 = calc_point_height(uVar5,uVar6);
  if ((short)iVar12 < frame_1c.local_1c.height) {
    if ((person->flags4 & 0x400) == 0) {
      if (person->model == 7) {
        if (person->tribe == player_tribe) {
          uVar17 = 0x1a;
        }
        else {
          uVar17 = 0x89;
        }
      }
      else {
        if (person->push_height < 0x5b) goto LAB_004e7615;
        uVar17 = 0xc4;
      }
      play_sound(person,uVar17,0);
    }
LAB_004e7615:
    person->flags4 = person->flags4 | 0x400;
    if ((person->flags2 & 0x40000) == 0) {
      person->push_height = person->push_height - movement_types[bVar3].sink_limit;
    }
    PART(uVar15,0,2) = person->push_x;
    psVar1 = &person->push_y;
    iVar16 = (int)(short)uVar15;
    iVar13 = (int)*psVar1;
    iVar12 = iVar16;
    if (iVar16 < 0) {
      iVar12 = -iVar16;
    }
    if (iVar12 < 2) {
      PART(uVar15,0,2) = 0;
    }
    else if (iVar16 < 1) {
      PART(uVar15,0,2) = (short)uVar15 + 2;
    }
    else {
      PART(uVar15,0,2) = (short)uVar15 + -2;
    }
    person->push_x = (short)uVar15;
    iVar12 = iVar13;
    if (iVar13 < 0) {
      iVar12 = -iVar13;
    }
    if (iVar12 < 2) {
      *psVar1 = *psVar1 - *psVar1;
    }
    else if (iVar13 < 1) {
      *psVar1 = *psVar1 + 2;
    }
    else {
      *psVar1 = *psVar1 + -2;
    }
    limit_walk_velocity((T_object *)person,&person->push_x);
    frame_1c.local_1c.x = frame_1c.local_1c.x + person->push_x;
    frame_1c.local_1c.height = frame_1c.local_1c.height + person->push_height;
    frame_1c.local_1c.y = frame_1c.local_1c.y + *psVar1;
    uVar5 = person->heading + 0x93 & 0x7ff;
    person->heading = uVar5;
  }
  else {
    if ((person->flags4 & 0x400) != 0) {
      frame_1c.local_c = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_c) + 1))->v,1);
    }
    person->flags4 = person->flags4 & 0xfffffbff;
    if ((char)frame_1c.local_c != '\0') {
      if (person->push_height < -99) {
        PART(frame_1c.local_14,0,2) = CONCAT11(PART(frame_1c.local_1c.y,1,1),PART(frame_1c.local_1c.x,1,1));
        if ((terrain_categories
             [(&game_state.cells[0].category)
              [(((ushort)frame_1c.local_14 & 0xfe) * 2 | (ushort)frame_1c.local_14 & 0xfe00) * 4] & 0xf].kind & 2) ==
            0) {
          if (person->push_height < -199) {
            damage_person(person,-1,fall_damage,'\x01');
          }
          if (0 < person->life) {
            if (person->model == 7) {
              uVar17 = 0x1b;
            }
            else {
              if (person->model == 1) goto LAB_004e73de;
              uVar17 = 9;
            }
            play_sound(person,uVar17,0);
          }
        }
      }
LAB_004e73de:
      if (person->class == 1) {
        refresh_person_animation(person);
      }
      create_object(7,3,person->tribe,&frame_1c.local_1c);
    }
    psVar1 = &person->push_height;
    terrain_drift(&frame_1c.local_1c,(short *)&frame_1c.local_14);
    person->push_x = person->push_x + (ushort)frame_1c.local_14;
    psVar2 = &person->push_y;
    *psVar1 = *psVar1 + PART(frame_1c.local_14,2,2);
    sVar9 = *psVar2 + frame_1c.local_10;
    frame_1c.local_4 = CONCAT22(PART(frame_1c.local_4,2,2),sVar9);
    *psVar2 = sVar9;
    frame_1c.local_c = (uint)PART(frame_1c.local_1c.y,1,1) * 0x100 + (uint)PART(frame_1c.local_1c.x,1,1);
    frame_1c.local_14 = game_state.walk_map_pointer;
    if ((*(byte *)(game_state.walk_map_pointer + ((int)frame_1c.local_c >> 3)) &
        '\x01' << ((byte)frame_1c.local_c & 7)) != 0) {
      PART(frame_1c.local_14,0,2) = CONCAT11(PART(frame_1c.local_1c.y,1,1),PART(frame_1c.local_1c.x,1,1));
      if ((terrain_categories
           [(&game_state.cells[0].category)
            [(((ushort)frame_1c.local_14 & 0xfe) * 2 | (ushort)frame_1c.local_14 & 0xfe00) * 4] & 0xf].kind & 0x3e) ==
          0) {
        sVar4 = *(short *)&movement_types[bVar3].field_0x14;
      }
      else {
        sVar4 = *(short *)&movement_types[bVar3].field_0x16;
      }
      sVar10 = person->push_x;
      iVar12 = (int)sVar9;
      uVar15 = (uint)sVar10;
      frame_1c.local_14 = uVar15;
      if ((int)uVar15 < 0) {
        frame_1c.local_14 = -uVar15;
      }
      if ((int)frame_1c.local_14 < (int)sVar4) {
        sVar10 = 0;
      }
      else if ((int)uVar15 < 1) {
        sVar10 = sVar10 + sVar4;
      }
      else {
        sVar10 = sVar10 - sVar4;
      }
      person->push_x = sVar10;
      iVar16 = iVar12;
      if (iVar12 < 0) {
        iVar16 = -iVar12;
      }
      if (iVar16 < sVar4) {
        *psVar2 = *psVar2 - sVar9;
      }
      else if (iVar12 < 1) {
        *psVar2 = *psVar2 + sVar4;
      }
      else {
        *psVar2 = *psVar2 - sVar4;
      }
    }
    frame_1c.local_8 = psVar1;
    limit_walk_velocity((T_object *)person,&person->push_x);
    frame_1c.local_1c.x = frame_1c.local_1c.x + person->push_x;
    frame_1c.local_1c.height = frame_1c.local_1c.height + *frame_1c.local_8;
    frame_1c.local_1c.y = frame_1c.local_1c.y + *psVar2;
    uVar15 = (uint)(ushort)(frame_1c.local_1c.x - person->x);
    uVar11 = (uint)(ushort)(frame_1c.local_1c.y - person->y);
    if (0x7fff < uVar15) {
      uVar15 = uVar15 - 0x10000;
    }
    if (0x7fff < uVar11) {
      uVar11 = uVar11 - 0x10000;
    }
    uVar6 = calc_angle(uVar15,-uVar11);
    uVar6 = uVar6 & 0x7ff;
    uVar5 = uVar6;
    if ((person->flags2 & 0x8000) != 0) {
      uVar5 = uVar6 + 0x400 & 0x7ff;
    }
    person->heading = uVar6;
  }
  person->angle = uVar5;
  bounce_off_obstacle((T_object *)person,&frame_1c.local_1c,'\x01');
  settle_person((T_object *)person,&frame_1c.local_1c);
LAB_004e76d8:
  if ((person->flags2 & 2) == 0) {
    iVar12 = calc_point_height(frame_1c.local_1c.x,frame_1c.local_1c.y);
    if (frame_1c.local_1c.height < (short)iVar12) {
      frame_1c.local_1c.height = (short)iVar12;
    }
  }
  uVar15 = move_object((T_object *)person,&frame_1c.local_1c);
  if (person->support_height != 0) {
    PART(frame_1c.local_14,0,2) = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    uVar11 = ((ushort)frame_1c.local_14 & 0xfe) * 2 | (ushort)frame_1c.local_14 & 0xfe00;
    if (((*(byte *)((int)&game_state.cells[0].flags + uVar11 * 4 + 1) & 2) == 0) ||
       (building_types
        [object_by_id[(&game_state.cells[0].building)[uVar11 * 2] & 0x3ff]->model].platform_height
        == 0)) {
      person->support_height = 0;
    }
  }
  if (((((byte)level_flags & 4) != 0) && (iVar12 = 0, uVar15 != 0)) &&
     (person->tribe == player_tribe)) {
    uVar11 = (uint)frame_1c.local_8 >> 8;
    frame_1c.local_8 = (short *)((uint)frame_1c.local_8 & 0xffffff00);
    PART(uVar15,0,2) = person->x;
    PART(uVar15,2,2) = person->y;
    frame_1c.local_10 = person->height;
    iVar16 = (person->heading & 0x7ff) * 4;
    uVar14 = (*(int *)(sine_table + iVar16) << 9) >> 0x10;
    iVar13 = (*(int *)(cosine_table + iVar16) << 9) >> 0x10;
    frame_1c.local_14 = uVar15;
    do {
      PART(frame_1c.local_14,0,2) =
           CONCAT11((char)((ushort)PART(uVar15,2,2) >> 8),(char)((ushort)(short)uVar15 >> 8));
      if (((&game_state.cells[0].flags)[((ushort)frame_1c.local_14 & 0xfe) * 2 | (ushort)frame_1c.local_14 & 0xfe00] &
          8) == 0) {
        frame_1c.local_8 = (short *)CONCAT31((int3)uVar11,1);
        break;
      }
      PART(frame_1c.local_c,0,2) = (short)((uint)(*(int *)(sine_table + iVar16) << 9) >> 0x10);
      PART(uVar15,0,2) = (short)uVar15 + (short)frame_1c.local_c;
      iVar12 = iVar12 + 1;
      PART(frame_1c.local_4,0,2) = (short)((uint)(*(int *)(cosine_table + iVar16) << 9) >> 0x10);
      PART(uVar15,2,2) = PART(uVar15,2,2) + (short)frame_1c.local_4;
    } while (iVar12 < 5);
    frame_1c.local_c = uVar14;
    frame_1c.local_4 = iVar13;
    if ((char)frame_1c.local_8 != '\0') {
      frame_1c.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_14) + 1))->v,(char)(person->x >> 8)) & 0xfffffffe;
      frame_1c.local_14 = CONCAT22(PART(frame_1c.local_14,2,2),CONCAT11((char)(person->y >> 8),(char)frame_1c.local_14)) &
                 0xfffffeff;
      reveal_cells(2,frame_1c.local_14);
    }
  }
  advance_route(person);
  return;
}
