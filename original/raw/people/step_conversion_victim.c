#include "../original.h"

// 004d83b0
/* WARNING: Removing unreachable block (ram,0x004d8af0) */
/* WARNING: Removing unreachable block (ram,0x004d8afa) */
/* State 23: walk to a seat, sit and listen to the Preacher until converted or freed. */

byte step_conversion_victim(T_person *person)

{
  ushort *puVar1;
  sbyte sVar2;
  byte bVar3;
  undefined2 uVar4;
  undefined2 uVar5;
  bool bVar6;
  byte bVar7;
  char cVar8;
  short sVar9;
  ushort uVar10;
  uint uVar11;
  T_object *poVar12;
  uint uVar13;
  int iVar14;
  T_order *poVar15;
  T_object *poVar16;
  undefined2 local_32;
  struct __attribute__((packed)) { ushort local_30; ushort uStack_2e; ushort local_2c; undefined2 uStack_2a; uint local_28; uint local_24; int local_20; uint local_1c; uint local_18; uint local_14; uint local_10; uint local_c; T_position local_8; char tail[2]; } frame_30;

  sVar2 = person->tribe;
  poVar16 = (T_object *)0x0;
  bVar6 = false;
  frame_30.local_20 = 0;
  if (((person->work_target != 0) &&
      (poVar12 = object_by_id[person->work_target], (poVar12->flags2 & 1) == 0)) &&
     (poVar12->class != 0)) {
    poVar16 = poVar12;
  }
  if (poVar16 == (T_object *)0x0) {
    if (((byte)game_state.game_flags & 2) == 0) {
      return person_types[person->model].default_state;
    }
    if (person->model != 7) {
      return person_types[person->model].default_state;
    }
    return 0x27;
  }
  if (((person->flags2 & 0x2004) != 0) || ((poVar16->state != 10 && (poVar16->state != 0x21)))) {
LAB_004d8d88:
    if (((byte)game_state.game_flags & 2) == 0) {
      return person_types[person->model].default_state;
    }
    if (person->model != 7) {
      return person_types[person->model].default_state;
    }
    return 0x27;
  }
  poVar15 = (T_order *)0x0;
  uVar11 = (uint)*(ushort *)&poVar16->field_0x9b;
  if ((uVar11 != 0) ||
     (uVar11 = (uint)*(ushort *)(&poVar16->field_0x8b + (uint)(byte)poVar16->field_0xa6 * 2),
     uVar11 != 0)) {
    poVar15 = game_state.orders + uVar11;
  }
  if (((((poVar15 == (T_order *)0x0) || ((poVar15->flags & 1) != 0)) ||
       ((bVar3 = poVar15->command, bVar3 != 0x11 && ((bVar3 != 0x1f && (bVar3 != 0x20)))))) ||
      ((poVar16->flags2 & 0x2004) != 0)) || (poVar16->speed != 0)) goto LAB_004d8d88;
  sVar9 = person->timer;
  person->timer = sVar9 + -1;
  iVar14 = conversion_turns;
  if ((-1 < sVar9) && ((game_state.tribes[sVar2].flags2 & 0x40) == 0)) {
LAB_004d8867:
    bVar3 = person->substate;
    switch(bVar3) {
    case 0:
      uVar13 = (uint)person->x - (uint)poVar16->x;
      uVar11 = uVar13;
      if ((int)uVar13 < 0) {
        uVar11 = -uVar13;
      }
      frame_30.local_c = uVar13;
      if (((uVar11 & 0x8000) != 0) && (frame_30.local_c = uVar11 - 0x10000, (int)uVar13 < 1)) {
        frame_30.local_c = 0x10000 - uVar11;
      }
      uVar13 = (uint)person->y - (uint)poVar16->y;
      uVar11 = uVar13;
      if ((int)uVar13 < 0) {
        uVar11 = -uVar13;
      }
      frame_30.local_10 = uVar13;
      if (((uVar11 & 0x8000) != 0) && (frame_30.local_10 = uVar11 - 0x10000, (int)uVar13 < 1)) {
        frame_30.local_10 = 0x10000 - uVar11;
      }
      iVar14 = find_sermon_seat(person->work_target,frame_30.local_c,frame_30.local_10);
      if (iVar14 == -1) {
        person->substate = 2;
        person->speed = 0;
        uVar10 = (person->cargo == 0) - 1 & 4;
        if (((person->flags2 & 0x80000) != 0) && (uVar10 = 0xc, (person->flags4 & 0x400) == 0)) {
          uVar10 = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar10 * 9]);
        return 0;
      }
      person->animation_mode = (byte)iVar14;
      frame_30.local_30 = sermon_seats[iVar14 * 2] + poVar16->x;
      frame_30.uStack_2e = sermon_seats[iVar14 * 2 + 1] + poVar16->y;
      set_planned_person_destination(person,&frame_30.local_30);
      person->substate = 1;
      break;
    case 1:
      if ((person->counter & 1) == 0) {
        uVar11 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar13 = (int)uVar11 >> 0x1f;
        if ((0x6f < (int)((uVar11 ^ uVar13) - uVar13)) ||
           (uVar11 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar13 = (int)uVar11 >> 0x1f, bVar6 = true, 0x6f < (int)((uVar11 ^ uVar13) - uVar13))) {
          bVar6 = false;
        }
        if (bVar6) {
          uVar11 = (uint)person->animation_mode;
          iVar14 = sermon_seat_free(person->work_target,uVar11);
          if (iVar14 == 0) {
            person->substate = 0;
            return 0;
          }
          frame_30.local_30 = sermon_seats[uVar11 * 2] + poVar16->x;
          frame_30.uStack_2e = sermon_seats[uVar11 * 2 + 1] + poVar16->y;
          frame_30.local_8.x = frame_30.local_30;
          frame_30.local_8.y = frame_30.uStack_2e;
          iVar14 = calc_point_height(frame_30.local_30,frame_30.uStack_2e);
          frame_30.local_8.height = (short)iVar14;
          move_object((T_object *)person,&frame_30.local_8);
          person->substate = 2;
          person->speed = 0;
          uVar10 = (person->cargo == 0) - 1 & 4;
          if (((person->flags2 & 0x80000) != 0) && (uVar10 = 0xc, (person->flags4 & 0x400) == 0)) {
            uVar10 = 2;
            person->flags2 = person->flags2 & 0xffff7fff;
          }
          set_person_animation
                    (person,person_animation_rows[(uint)person->model + (short)uVar10 * 9]);
          return 0;
        }
      }
      break;
    case 2:
      person->substate = bVar3 + 1;
      person->flags2 = person->flags2 & 0xffdfffff;
      uVar11 = (uint)(ushort)(poVar16->x - person->x);
      uVar13 = (uint)(ushort)(poVar16->y - person->y);
      if (0x7fff < uVar11) {
        uVar11 = uVar11 - 0x10000;
      }
      if (0x7fff < uVar13) {
        uVar13 = uVar13 - 0x10000;
      }
      uVar10 = calc_angle(uVar11,-uVar13);
      release_route((T_object *)person);
      person->turn_to_x = uVar10 & 0x7ff;
      uVar11 = person->flags2;
      person->flags2 = uVar11 | 0x80;
      person->flags2 = uVar11 | 0x1080;
      return 0;
    case 3:
      if (((person->counter & 0xf) == 0) &&
         (uVar13 = game_state.random * 0x24a1 + 0x24df, uVar11 = uVar13 >> 0xd,
         frame_30.local_28 = uVar11 | uVar13 * 0x80000, game_state.random = frame_30.local_28, (uVar11 & 1) == 0)) {
        person->substate = person->substate + 1;
        bVar3 = *(byte *)(person_animation_rows + person->model + 0x75);
        set_person_animation(person,(ushort)bVar3);
        person->frame = 0;
        person->frame_time = 1;
        person->order_phase =
             animation_directions[(short)person_animations[(uint)(ushort)bVar3 * 2]].frame_count *
             (draw_types[person->draw_type].step + 1);
        return 0;
      }
      break;
    case 4:
      bVar7 = person->order_phase - 1;
      person->order_phase = bVar7;
      if ((char)bVar7 < '\x01') {
        person->substate = bVar3 + 1;
        set_person_animation(person,(ushort)*(byte *)(person_animation_rows + person->model + 0x75))
        ;
        person->frame = 0;
        person->frame_time = 1;
        iVar14 = (int)person->cargo;
        bVar3 = animation_directions
                [(short)person_animations[person_animation_rows[person->model + 0x75] * 2]].
                frame_count;
        *(byte *)&person->render_flags = (byte)person->render_flags | 2;
        person->frame_time = 1;
        person->frame = bVar3 - 1;
        if (iVar14 != 0) {
          if (0 < iVar14) {
            do {
              poVar16 = create_object(5,0xb,0xff,(T_position *)&person->x);
              if (poVar16 == (T_object *)0x0) break;
              iVar14 = iVar14 + -100;
              move_object(poVar16,(T_position *)&person->x);
              play_sound(person,0xb,0);
            } while (0 < iVar14);
          }
          if (iVar14 < 0) {
            iVar14 = 0;
          }
          person->cargo = (short)iVar14;
          return 0;
        }
      }
      break;
    case 6:
      if ((person->counter & 1) == 0) {
        cVar8 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
        if (cVar8 != '\0') {
          person->work_target = 0;
          uVar4 = person->x;
          uVar5 = person->y;
          frame_30.local_2c = uVar4;
          frame_30.uStack_2a = uVar5;
          iVar14 = cell_at_point(&frame_30.local_2c);
          if ((*(byte *)(iVar14 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[*(ushort *)(iVar14 + 8) & 0x3ff],(short *)&frame_30.local_2c)
            ;
          }
          set_person_anchor(person,&frame_30.local_2c);
          if (((byte)game_state.game_flags & 2) == 0) {
            return person_types[person->model].default_state;
          }
          if (person->model != 7) {
            return person_types[person->model].default_state;
          }
          return 0x27;
        }
      }
    }
    return 0;
  }
  uVar11 = game_state.random * 0x24a1 + 0x24df;
  frame_30.local_14 = uVar11 >> 0xd | uVar11 * 0x80000;
  if ((frame_30.local_14 % (uint)conversion_chance == 1) ||
     (((PART(load_level_flags,3,1) & 4) != 0 || ((game_state.tribes[sVar2].flags2 & 0x40) != 0)))) {
    bVar6 = true;
  }
  game_state.random = frame_30.local_14;
  if (!bVar6) {
    uVar11 = conversion_turns >> 3;
    person->timer = (short)conversion_turns;
    if (uVar11 != 0) {
      uVar13 = game_state.random * 0x24a1 + 0x24df;
      frame_30.local_24 = uVar13 >> 0xd | uVar13 * 0x80000;
      game_state.random = frame_30.local_24;
      person->timer =
           person->timer +
           ((short)(frame_30.local_24 % uVar11) - (short)((int)(uVar11 - (iVar14 >> 0x1f)) >> 1));
    }
    goto LAB_004d8867;
  }
  if ((person->flags4 & 0x800) == 0) {
    if ((199 < (int)game_state.tribes[poVar16->tribe].people_count) &&
       ((game_state.tribes[sVar2].flags2 & 0x40) == 0)) goto LAB_004d87f0;
    *(int *)creation_args_top = (int)(short)person->x;
    *(int *)&creation_args_top->field_0x4 = (int)(short)person->y;
    creation_args_top->unit_ptr = (T_object *)(int)(short)person->heading;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    poVar12 = create_object(1,person->model,poVar16->tribe,(T_position *)&person->x);
    puVar1 = &game_state.tribes[person->tribe].people_lost_to_conversion;
    *puVar1 = *puVar1 + 1;
    uVar13 = game_state.random * 0x24a1 + 0x24df;
    uVar11 = uVar13 >> 0xd;
    game_state.random = uVar11 | uVar13 * 0x80000;
    frame_30.local_18 = game_state.random;
    circle_point(0x500,0x40,uVar11 & 0x3f,(int *)&frame_30.local_c,(int *)&frame_30.local_10);
    frame_30.local_30 = poVar16->x + (short)frame_30.local_c;
    frame_30.uStack_2e = poVar16->y + (short)frame_30.local_10;
    if (poVar12 == (T_object *)0x0) goto LAB_004d87f0;
    local_32 = CONCAT11((char)(frame_30.uStack_2e >> 8),(char)(frame_30.local_30 >> 8));
    uVar11 = (local_32 & 0xfe) * 2 | local_32 & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar11 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar11 * 2] & 0x3ff],
                 (short *)&frame_30.local_30);
    }
    set_planned_person_destination(poVar12,&frame_30.local_30);
    *(uint *)&poVar12->field_0x68 = CONCAT22(frame_30.uStack_2e,frame_30.local_30);
    *(ushort *)&poVar12->field_0x68 = (frame_30.local_30 & 0xfe00) + 0x100;
    *(ushort *)&poVar12->field_0x6a = (*(ushort *)&poVar12->field_0x6a & 0xfe00) + 0x100;
    poVar12->field_0x82 = poVar12->field_0x82 & 0xf0;
    poVar12->field_0x82 = 0;
    uVar11 = (int)movement_types[poVar12->physics].speed >> 2;
    if (uVar11 == 0) {
      uVar11 = 1;
    }
    uVar13 = game_state.random * 0x24a1 + 0x24df;
    frame_30.local_1c = uVar13 >> 0xd | uVar13 * 0x80000;
    sVar9 = (short)((int)movement_types[poVar12->physics].speed + frame_30.local_1c % uVar11);
    game_state.random = frame_30.local_1c;
    poVar12->speed = sVar9;
    if ((poVar12->flags3 & 0x80000) != 0) {
      poVar12->speed = sVar9 * 2;
    }
    set_person_animation_row
              (poVar12,(-(uint)(*(short *)&poVar12->draw_stage == 0) & 0xfffffffc) + 5);
    poVar12->flags4 = poVar12->flags4 | 0x40000;
    poVar12->flags3 = poVar12->flags3 | 0x1000000;
    iVar14 = person_task_2(poVar16);
    if ((iVar14 != 0) &&
       (game_state.computer_attributes[game_state.tribes[poVar16->tribe].index][0x29] != 0)) {
      add_attack_damage(poVar16,person_types[person->model].kill_value);
    }
    poVar16 = create_object(7,0x3a,0xff,(T_position *)&person->x);
    if (poVar16 != (T_object *)0x0) {
      play_sound(person,5,0);
      *(ushort *)&poVar16->field_0x72 = poVar12->id;
    }
  }
  frame_30.local_20 = 1;
LAB_004d87f0:
  if (frame_30.local_20 != 0) {
    remove_person(person);
  }
  return 0;
}
