#include "../original.h"

// 004ddb30
/* WARNING: Removing unreachable block (ram,0x004ddea8) */
/* WARNING: Removing unreachable block (ram,0x004ddeb2) */
/* Height, speed, tilt and model of the flying Angel */

void fly_angel(T_person *person)

{
  short *velocity;
  short *psVar1;
  undefined1 uVar2;
  undefined1 uVar3;
  ushort uVar4;
  ushort uVar5;
  undefined2 uVar6;
  undefined2 uVar7;
  T_person *person_00;
  bool bVar8;
  bool bVar9;
  bool bVar10;
  ushort uVar11;
  short sVar12;
  short sVar13;
  T_object *poVar14;
  uint uVar15;
  int iVar16;
  ushort uVar17;
  int iVar18;
  uint uVar19;
  int iVar20;
  uint uVar21;
  bool bVar22;
  undefined2 local_36;
  undefined2 local_34;
  undefined2 uStack_30;
  short local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  velocity = &person->push_x;
  bVar8 = false;
  uVar6 = person->x;
  uVar7 = person->y;
  frame_8.local_8.height = person->height;
  bVar9 = false;
  bVar10 = false;
  uVar4 = person->anchor_y;
  uVar11 = person->anchor_x;
  iVar18 = (int)(short)uVar11;
  uVar5 = person->orders[7];
  uVar19 = person->flags2 & 0xffffffdf;
  person->flags2 = uVar19;
  bVar22 = person->route_step == 3;
  if ((person->substate == 6) && (person->animation_mode == 2)) {
    bVar9 = true;
  }
  frame_8.local_8.x = uVar6;
  frame_8.local_8.y = uVar7;
  uVar15 = (uint)uVar5;
  switch(person->route_step) {
  case 0:
    person->flags2 = uVar19 | 0x20;
    uVar15 = (uint)uVar5;
    break;
  case 1:
  case 5:
    person->flags2 = uVar19 | 0x20;
    local_34 = CONCAT11((char)((ushort)uVar7 >> 8),(char)((ushort)uVar6 >> 8));
    poVar14 = balloon_in_cell(((local_34 & 0xfe) * 2 | local_34 & 0xfe00) * 4 + 0x8a03e4);
    person->anchor_x = 0x30;
    if (poVar14 == (T_object *)0x0) {
      person->anchor_x = 8;
    }
    if (person->order_aux == 0) {
      if (person->route_step != 5) {
        uVar19 = game_state.random * 0x24a1 + 0x24df;
        uVar15 = uVar19 >> 0xd;
        game_state.random = uVar15 | uVar19 * 0x80000;
        release_route((T_object *)person);
        uVar19 = person->flags2;
        person->flags2 = uVar19 | 0x80;
        person->flags2 = uVar19 | 0x1080;
        person->turn_to_x = (ushort)uVar15 & 0x7ff;
      }
      uVar19 = game_state.random * 0x24a1 + 0x24df;
      uVar15 = uVar19 >> 0xd;
      uVar19 = uVar15 | uVar19 * 0x80000;
      uVar21 = game_state.random >> 0x10;
      game_state.random = uVar19;
      sVar13 = height_of_thing_at(CONCAT22((short)(uVar19 >> 0x10),person->x),
                                  CONCAT22((short)uVar21,person->y));
      person->anchor_y = person->order_cell + sVar13 + ((ushort)uVar15 & 0x1f);
      uVar15 = game_state.random * 0x24a1 + 0x24df;
      uVar19 = uVar15 >> 0xd;
      game_state.random = uVar19 | uVar15 * 0x80000;
      person->order_aux = ((byte)uVar19 & 0xf) + 8;
      uVar15 = (uint)uVar5;
    }
    else {
      person->order_aux = person->order_aux - 1;
      uVar15 = (uint)uVar5;
    }
    break;
  case 2:
  case 3:
    uVar15 = 2;
    if (person->speed != 0) {
      iVar20 = calc_distance_toroidal((short *)&person->x,(short *)&person->waypoint_x);
      iVar20 = iVar20 / (int)person->speed;
      if (iVar20 < 1) {
        iVar20 = 1;
      }
      uVar15 = ((int)(short)uVar4 - (int)person->height) / iVar20;
      if ((int)uVar15 < 0) {
        uVar15 = -uVar15;
      }
    }
    break;
  case 4:
    uVar15 = (uint)uVar5;
    if (person->turn_to_x != person->heading) {
      bVar10 = true;
      local_c = turn_direction(person->heading,person->turn_to_x);
      uVar15 = (uint)uVar5;
    }
    break;
  case 7:
    bVar8 = true;
    person->flags2 = uVar19 | 0x20;
    uVar15 = (uint)uVar5;
    break;
  case 8:
    uVar17 = person->angle + (char)person->order_phase * 0x1c & 0x7ff;
    person->heading = uVar17;
    person->angle = uVar17;
    uVar15 = (uint)uVar5;
  }
  uStack_30 = (undefined2)uVar15;
  if (bVar8) goto LAB_004de205;
  iVar20 = (int)person->speed;
  if (iVar20 != iVar18) {
    if (iVar20 < iVar18) {
      if (person->speed < 4) {
        person->speed = 4;
      }
      else {
        sVar13 = (short)((int)(iVar20 * 0x26 + (iVar20 * 0x26 >> 0x1f & 0x1fU)) >> 5);
        person->speed = sVar13;
        if (iVar18 < sVar13) goto LAB_004dde42;
      }
    }
    else {
      sVar13 = (short)((int)(iVar20 * 0x1e + (iVar20 * 0x1e >> 0x1f & 0x1fU)) >> 5);
      person->speed = sVar13;
      if (sVar13 < iVar18) {
LAB_004dde42:
        person->speed = uVar11;
      }
    }
  }
  if ((person->flags2 & 0x2000) != 0) {
    step_push(person,&frame_8.local_8);
    person->flags2 = person->flags2 & 0xffffdfff;
  }
  if ((person->flags2 & 0x80000) == 0) {
    sVar13 = person->speed;
    if (sVar13 != 0) {
      if ((person->flags2 & 0x80) == 0) {
        uVar19 = (uint)(ushort)(person->turn_to_x - person->x);
        uVar21 = (uint)(ushort)(person->turn_to_y - person->y);
        if (0x7fff < uVar19) {
          uVar19 = uVar19 - 0x10000;
        }
        if (0x7fff < uVar21) {
          uVar21 = uVar21 - 0x10000;
        }
        uVar11 = calc_angle(uVar19,-uVar21);
        uVar11 = uVar11 & 0x7ff;
      }
      else {
        uVar11 = person->turn_to_x;
      }
      person->heading = uVar11;
      if ((person->flags2 & 0x20) == 0) {
        if ((person->flags2 & 0x8000) != 0) {
          uVar11 = uVar11 + 0x400 & 0x7ff;
        }
        sVar12 = 0x38;
        if (bVar22) {
          sVar12 = 0x70;
        }
        uVar11 = turn_angle_toward(person->angle,uVar11,sVar12);
        person->angle = uVar11;
      }
      clear_horizontal_velocity(velocity);
      clear_downward_velocity(velocity);
      add_velocity(velocity,(int)sVar13,(int)(short)person->heading);
      sVar13 = movement_types[person->physics].x;
      iVar20 = (int)sVar13;
      sVar12 = movement_types[person->physics].climb_limit;
      if ((int)*velocity < -iVar20) {
        *velocity = -sVar13;
      }
      if (iVar20 < *velocity) {
        *velocity = sVar13;
      }
      if ((int)person->push_y < -iVar20) {
        person->push_y = -sVar13;
      }
      if (iVar20 < person->push_y) {
        person->push_y = sVar13;
      }
      if ((int)person->push_height < -(int)sVar12) {
        person->push_height = -sVar12;
      }
      if ((int)sVar12 < (int)person->push_height) {
        person->push_height = sVar12;
      }
      frame_8.local_8.x = frame_8.local_8.x + *velocity;
      frame_8.local_8.height = frame_8.local_8.height + person->push_height;
      frame_8.local_8.y = frame_8.local_8.y + person->push_y;
    }
  }
  else {
    person->push_height = 0;
    apply_friction(velocity,8);
    if (person->route_step == 8) {
      sVar13 = movement_types[person->physics].x;
      iVar20 = (int)sVar13;
      sVar12 = movement_types[person->physics].climb_limit;
      if ((int)*velocity < -iVar20) {
        *velocity = -sVar13;
      }
      if (iVar20 < *velocity) {
        *velocity = sVar13;
      }
      psVar1 = &person->push_y;
      if ((int)*psVar1 < -iVar20) {
        *psVar1 = -sVar13;
      }
      if (iVar20 < *psVar1) {
        *psVar1 = sVar13;
      }
      if ((int)person->push_height < -(int)sVar12) {
        person->push_height = -sVar12;
      }
      if ((int)sVar12 < (int)person->push_height) {
LAB_004de0e7:
        person->push_height = sVar12;
      }
    }
    else {
      sVar13 = movement_types[person->physics].x1;
      iVar20 = (int)sVar13;
      sVar12 = movement_types[person->physics].y1;
      if ((int)*velocity < -iVar20) {
        *velocity = -sVar13;
      }
      if (iVar20 < *velocity) {
        *velocity = sVar13;
      }
      psVar1 = &person->push_y;
      if ((int)*psVar1 < -iVar20) {
        *psVar1 = -sVar13;
      }
      if (iVar20 < *psVar1) {
        *psVar1 = sVar13;
      }
      if ((int)person->push_height < -(int)sVar12) {
        person->push_height = -sVar12;
      }
      if ((int)sVar12 < (int)person->push_height) goto LAB_004de0e7;
    }
    if ((*velocity == 0) && (person->push_y == 0)) {
      person->flags2 = person->flags2 & 0xfff7ffff;
    }
    else {
      frame_8.local_8.x = frame_8.local_8.x + *velocity;
      frame_8.local_8.height = frame_8.local_8.height + person->push_height;
      frame_8.local_8.y = frame_8.local_8.y + person->push_y;
    }
  }
  uVar21 = (int)(short)uVar4 - (int)frame_8.local_8.height;
  uVar19 = uVar21;
  if ((int)uVar21 < 0) {
    uVar19 = -uVar21;
  }
  if ((int)uVar19 <= (int)(uVar15 * 2)) {
    uVar15 = (int)uVar15 / 2;
  }
  if ((int)uVar19 <= (int)uVar15) {
    uVar15 = (int)uVar15 / 2;
  }
  uStack_30 = (undefined2)uVar15;
  if ((int)uVar15 < (int)uVar19) {
    uVar19 = uVar15;
  }
  sVar13 = (short)uVar19;
  if ((int)uVar21 < 1) {
    sVar13 = -sVar13;
  }
  frame_8.local_8.height = frame_8.local_8.height + sVar13;
  iVar20 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
  sVar13 = (short)iVar20;
  sVar12 = height_of_thing_at(CONCAT22(frame_8.local_8.y,frame_8.local_8.x),CONCAT22(frame_8.local_8.height,frame_8.local_8.y));
  if ((bVar22) || (iVar20 = (int)sVar12, bVar9)) {
    iVar20 = (int)sVar13;
  }
  iVar20 = iVar20 + 100;
  if (frame_8.local_8.height <= iVar20) {
    if (iVar20 - frame_8.local_8.height < 0x40) {
      frame_8.local_8.height = (short)iVar20;
    }
    else {
      frame_8.local_8.height = frame_8.local_8.height + 0x40;
    }
  }
  if ((int)sVar13 < (int)frame_8.local_8.height) {
    person->flags4 = person->flags4 | 0x400;
  }
  else {
    person->flags4 = person->flags4 & 0xfffffbff;
    frame_8.local_8.height = sVar13;
  }
  move_object((T_object *)person,&frame_8.local_8);
LAB_004de205:
  if ((((byte)level_flags & 4) != 0) && (person->tribe == player_tribe)) {
    uVar2 = *(undefined1 *)((int)&person->x + 1);
    uVar3 = *(undefined1 *)((int)&person->y + 1);
    local_36 = CONCAT11(uVar3,uVar2);
    if (((&game_state.cells[0].flags)[(local_36 & 0xfe) * 2 | local_36 & 0xfe00] & 8) == 0) {
      reveal_cells(2,CONCAT22(uStack_30,CONCAT11(uVar3,uVar2)) & 0xfffffefe);
    }
  }
  person_00 = (T_person *)object_by_id[person->work_target];
  if (person_00 != (T_person *)0x0) {
    iVar20 = 0x45;
    if (((person->substate != 7) && (person->substate != 8)) && ((bVar22 || (bVar9)))) {
      iVar20 = 0x3e;
    }
    request_angel_model(person_00,iVar20,'\0');
    move_object((T_object *)person_00,(T_position *)&person->x);
    sVar12 = 1;
    person_00->flags2 = person_00->flags2 & 0xfffffffb;
    person_00->angle = person->angle;
    sVar13 = 0;
    if (((((person->flags2 & 0x8020) == 0) && (!bVar22)) && (!bVar9)) &&
       (iVar20 = (int)person->speed, iVar20 < iVar18)) {
      iVar16 = 100;
      if (iVar18 / 3 < iVar20) {
        iVar16 = iVar18 - iVar20;
      }
      if (iVar16 < 0) {
        iVar16 = 0;
      }
      if (100 < iVar16) {
        iVar16 = 100;
      }
      sVar13 = (short)((iVar16 * 0x1c7) / 100);
      sVar12 = 0x2d;
    }
    if ((person->substate == 9) && (person->animation_mode == 1)) {
      sVar12 = 0x22;
      sVar13 = 0x700;
    }
    sVar13 = turn_angle_toward(person_00->max_life,sVar13,sVar12);
    person_00->max_life = sVar13;
    sVar13 = 0;
    if ((((person->flags2 & 0x8020) == 0) && (!bVar22)) || (bVar10)) {
      if (bVar10) {
        iVar18 = 0xaa;
      }
      else {
        sVar13 = angle_distance(person->angle,person->heading);
        iVar18 = (int)sVar13;
        local_c = 0;
        if (0x200 < iVar18) {
          iVar18 = iVar18 / 3;
          local_c = turn_direction(person->angle,person->heading);
        }
      }
      if (0x155 < iVar18) {
        iVar18 = 0x155;
      }
      sVar13 = local_c * (short)iVar18;
    }
    sVar13 = turn_angle_toward(person_00->life,sVar13,0x38);
    person_00->life = sVar13;
    sVar13 = person->velocity_y;
    person_00->velocity_x = person->velocity_x;
    person_00->velocity_y = sVar13;
    person_00->velocity_height = person->velocity_height;
    *(undefined2 *)&person_00->field_0x28 = *(undefined2 *)&person->field_0x28;
  }
  return;
}
