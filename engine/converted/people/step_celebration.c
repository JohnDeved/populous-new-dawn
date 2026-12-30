#include "../original.h"

// 004e0af0
/* State 41: celebrate a victory with dances, shots, circles and chains of people. */

char step_celebration(T_person *person)

{
  T_object *poVar5;
  T_person *other;
  ulonglong uVar7;
  bool bVar8;
  T_person *ppVar9;
  ushort word;
  short number;
  int iVar21;
  uint uVar22;
  uint uVar23;
  byte value;
  T_person *follower;
  T_object *object;
  int iVar28;
  short *psVar30;
  uint uVar31;
  T_object *poVar32;
  bool bVar33;
  undefined2 cell;
  uint old_mode;
  int finished;
  int circle_size;
  uint drawn;
  uint collect;
  int pick_anew;
  int last_cell;
  int chain_whole;
  uint wander;
  uint follow;
  int spacing;
  T_position position;
  byte next;
  byte chosen;
  byte x;
  byte y;
  struct { T_cell *cell; ushort at; } around [9];
  struct { short count; byte mode; sbyte weight; } tally [3], swapped;
  T_position center;
  ushort destination [2];

  switch(person->substate) {
  case 0:
    if ((person->flags2 & 0x40000000) != 0) {
      person->idle_turns = 0;
      iVar21 = (int)person->cargo;
      person->link = 0;
      person->target = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      if (iVar21 != 0) {
        if (0 < iVar21) {
          do {
            object = create_object(5,0xb,0xff,(T_position *)&person->x);
            if (object == (T_object *)0x0) break;
            iVar21 = iVar21 + -100;
            play_sound(person,0xb,0);
          } while (0 < iVar21);
        }
        if (iVar21 < 0) {
          iVar21 = 0;
        }
        person->cargo = (short)iVar21;
      }
      person->speed = 0;
      word = (person->cargo == 0) - 1 & 4;
      if (((person->flags2 & 0x80000) != 0) && (word = 0xc, (person->flags4 & 0x400) == 0)) {
        word = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)word * 9]);
      if ((person->flags2 & 0x800000) != 0) {
        cell = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
        leave_building_slot(object_by_id
                            [(&game_state.cells[0].building)
                             [((cell & 0xfe) * 2 | cell & 0xfe00) * 2] & 0x3ff],(int)person)
        ;
        person->flags2 = person->flags2 & 0xffffffef;
      }
      if (person->model == 7) {
        next = 8;
      }
      else {
        next = (-(uint)(person->vehicle == 0) & 0xfffffffa) + 7;
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->substate = next;
    }
    break;
  case 1:
    bVar33 = false;
    bVar8 = false;
    finished = 0;
    if ((person->flags2 & 0x40000000) != 0) {
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->timer = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->animation_mode = 0;
      person->order_aux = 0;
    }
    value = person->animation_mode;
    if (value == 0) {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        drawn = uVar23 | uVar22 * 0x80000;
        value = ((byte)uVar23 & 7) + 8;
        game_state.random = drawn;
        person->order_phase = value;
        person->timer = (short)(char)value;
        set_person_animation(person,person_animation_rows[person->model + 0xe1]);
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        drawn = uVar22 >> 0xd | uVar22 * 0x80000;
        number = (short)((int)movement_types[person->physics].speed + drawn % uVar23);
        game_state.random = drawn;
        person->speed = number;
        if ((person->flags3 & 0x80000) != 0) {
          person->speed = number * 2;
        }
        bVar8 = true;
      }
      bVar33 = true;
      value = person->order_phase - 1;
      person->order_phase = value;
      if ((char)value < '\x01') {
        finished = 1;
      }
    }
    else if (value == 1) {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        drawn = uVar23 | uVar22 * 0x80000;
        game_state.random = drawn;
        person->order_phase = ((byte)uVar23 & 0xf) + 0x10;
        if (person->cargo == 0) {
          set_person_animation
                    (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x3f));
          person->frame = 0;
          person->frame_time = (short)draw_types[person->draw_type].frame_count;
        }
        else {
          set_person_animation
                    (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x24));
        }
        *(byte *)&person->assignment = (byte)person->assignment | 0x80;
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        drawn = uVar22 >> 0xd | uVar22 * 0x80000;
        number = (short)((int)movement_types[person->physics].speed + drawn % uVar23);
        game_state.random = drawn;
        person->speed = number;
        if ((person->flags3 & 0x80000) != 0) {
          person->speed = number * 2;
        }
        person->speed = person->speed / 3;
      }
      bVar33 = true;
      value = person->order_phase - 1;
      person->order_phase = value;
      if ((char)value < '\x01') {
        finished = 1;
      }
    }
    else if (value == 2) {
      if ((person->assignment & 0x10) != 0) {
        person->speed = 0;
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        drawn = uVar23 | uVar22 * 0x80000;
        game_state.random = drawn;
        person->order_phase = ((byte)uVar23 & 0xf) + 0x10;
        set_person_animation(person,person_animation_rows[person->model + 0x1b]);
      }
      if (((person->counter & 3) == 0) &&
         (other = game_state.tribes[person->tribe].shaman, other != (T_person *)0x0)) {
        uVar23 = (uint)(ushort)(other->x - person->x);
        uVar22 = (uint)(ushort)(other->y - person->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        word = calc_angle(uVar23,-uVar22);
        release_route((T_object *)person);
        person->turn_to_x = word & 0x7ff;
        uVar23 = person->flags2;
        person->flags2 = uVar23 | 0x80;
        person->flags2 = uVar23 | 0x1080;
      }
      value = person->order_phase - 1;
      person->order_phase = value;
      if ((char)value < '\x01') {
        finished = 1;
      }
    }
    if (((bVar33) || (bVar8)) &&
       ((number = person->timer + -1, person->timer = number, number < 1 || (bVar8)))) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      drawn = uVar23 | uVar22 * 0x80000;
      game_state.random = drawn;
      person->timer = ((ushort)uVar23 & 0xf) + 6;
      uVar23 = (uint)(ushort)(person->anchor_x - person->x);
      uVar22 = (uint)(ushort)(person->anchor_y - person->y);
      if (0x7fff < uVar23) {
        uVar23 = uVar23 - 0x10000;
      }
      if (0x7fff < uVar22) {
        uVar22 = uVar22 - 0x10000;
      }
      word = calc_angle(uVar23,-uVar22);
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      uVar7 = (ulonglong)game_state.random;
      drawn = game_state.random;
      release_route((T_object *)person);
      person->turn_to_x = (short)(uVar7 % 0x58e) + -0x2c7 + (word & 0x7ff) & 0x7ff;
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
    }
    iVar21 = 0;
    old_mode = (uint)person->animation_mode;
    if ((finished == 0) && (old_mode == 1)) {
      cell = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      iVar28 = 0;
      ppVar9 = (T_person *)0x0;
      for (other = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
          other != (T_person *)0x0; other = (T_person *)object_by_id[other->cell_next]) {
        follower = ppVar9;
        if ((((person != other) && (other->class == 1)) && (person->tribe == other->tribe)) &&
           (other->state == 0x29)) {
          value = other->substate;
          if (value == 1) {
            if ((other->animation_mode == 1) || (other->animation_mode == 0)) {
              iVar21 = iVar21 + 1;
            }
          }
          else {
            follower = other;
            if ((value != 3) && (follower = ppVar9, value == 4)) {
              iVar28 = iVar28 + 1;
            }
          }
        }
        ppVar9 = follower;
      }
      if ((iVar28 < 7) && ((ppVar9 != (T_person *)0x0 || (2 < iVar21)))) {
        person->speed = 0;
        if (ppVar9 == (T_person *)0x0) {
          person->substate = 3;
        }
        else {
          person->substate = 4;
        }
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    iVar21 = 0;
    if (finished == 0) break;
    value = person->order_aux;
    pick_anew = 0;
    chosen = 0;
    person->order_aux = value + 1;
    if (value < 4) {
      x = (byte)(person->x >> 8) & 0xfe;
      y = (byte)(person->y >> 8) & 0xfe;
      around[0].at = CONCAT11(y + 2,x - 2);
      around[1].at = CONCAT11(y + 2,x);
      around[2].at = CONCAT11(y + 2,x + 2);
      around[3].at = CONCAT11(y,x + 2);
      around[4].at = CONCAT11(y - 2,x + 2);
      around[5].at = CONCAT11(y - 2,x);
      around[6].at = CONCAT11(y - 2,x - 2);
      around[7].at = CONCAT11(y,x - 2);
      around[8].at = CONCAT11(y,x);
      for (iVar28 = 0; iVar28 < 9; iVar28 = iVar28 + 1) {
        around[iVar28].cell = (T_cell *)((byte *)game_state.cells +
                          ((around[iVar28].at & 0xfe) * 2 | around[iVar28].at & 0xfe00) * 4);
      }
      *(uint *)&tally[0] = DAT_005d4858;
      *(uint *)&tally[1] = DAT_005d485c;
      *(uint *)&tally[2] = DAT_005d4860;
      for (iVar28 = 0; iVar28 < 9; iVar28 = iVar28 + 1) {
        for (other = (T_person *)object_by_id[(short)around[iVar28].cell->first_object];
            other != (T_person *)0x0; other = (T_person *)object_by_id[other->cell_next]) {
          if ((((person != other) && (other->class == 1)) && (person->tribe == other->tribe)) &&
             (((other->state == 0x29 && (other->substate == 1)) &&
              (calc_squared_distance_toroidal((T_position *)&person->x,(T_position *)&other->x) <
               0x27101)))) {
            iVar21 = iVar21 + 1;
            tally[other->animation_mode].count =
                 tally[other->animation_mode].count + tally[other->animation_mode].weight;
          }
        }
      }
      if (iVar21 == 0) goto LAB_004e15d9;
      do {
        bVar33 = true;
        for (iVar21 = 0; iVar21 < 2; iVar21 = iVar21 + 1) {
          if (tally[iVar21 + 1].count < tally[iVar21].count) {
            swapped = tally[iVar21 + 1];
            tally[iVar21 + 1] = tally[iVar21];
            tally[iVar21] = swapped;
            bVar33 = false;
          }
        }
      } while (!bVar33);
      chosen = tally[0].mode;
    }
    else {
LAB_004e15d9:
      pick_anew = 1;
    }
    if ((pick_anew != 0) && (person->order_aux = 0, old_mode == 0)) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      game_state.random = uVar23 | uVar22 * 0x80000;
      chosen = 2;
      if (((byte)uVar23 & 7) < 4) {
        chosen = 1;
      }
    }
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->animation_mode = chosen;
    if ((person->model == 6) &&
       (uVar22 = game_state.random * 0x24a1 + 0x24df, uVar23 = uVar22 >> 0xd,
       game_state.random = uVar23 | uVar22 * 0x80000, (uVar23 & 3) == 0)) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      person->animation_mode = 1;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    if (person->animation_mode == 1) {
      word = person->assignment;
      if ((word & 0x10) != 0) {
        person->speed = 0;
        person->assignment = word & 0xffef;
        number = 0xf;
        if (((person->flags2 & 0x80000) != 0) && (number = 0xc, (person->flags4 & 0x400) == 0)) {
          number = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + number * 9]);
        person->frame = 0;
        person->frame_time = 1;
        person->timer =
             (draw_types[person->draw_type].step + 1) *
             (ushort)animation_directions[(short)person->sprite].frame_count;
        position.x = person->x;
        position.y = person->y;
        position.height = person->height;
        move_by_angle(&position,person->heading,0x500);
        position.height = position.height + 0xc00;
        launch_firewarrior_volley(person,(T_object *)0x0,(uint)&position);
      }
      psVar30 = &person->timer;
      *psVar30 = *psVar30 + -1;
      if (*psVar30 == 0) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
    }
    else if (person->animation_mode == 2) {
      word = person->assignment;
      if ((word & 0x10) != 0) {
        person->assignment = word & 0xffef;
        number = 0xf;
        if (((person->flags2 & 0x80000) != 0) && (number = 0xc, (person->flags4 & 0x400) == 0)) {
          number = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + number * 9]);
        person->frame_time = 1;
        person->frame = 0;
        person->frame = 0;
        *(byte *)&person->render_flags = (byte)person->render_flags | 2;
        person->frame_time = 1;
        person->timer = 0x10;
      }
      psVar30 = &person->timer;
      *psVar30 = *psVar30 + -1;
      if (*psVar30 == 0) {
        person->substate = 1;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      drawn = uVar23 | uVar22 * 0x80000;
      game_state.random = drawn;
      person->order_phase = ((byte)uVar23 & 0x1f) + 0x28;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      drawn = uVar23 | uVar22 * 0x80000;
      game_state.random = drawn;
      person->timer = (ushort)uVar23 & 0x7ff;
      if (person->cargo == 0) {
        set_person_animation(person,(ushort)*(byte *)(person_animation_rows + person->model + 0x3f))
        ;
        person->frame = 0;
        person->frame_time = (short)draw_types[person->draw_type].frame_count;
      }
      else {
        set_person_animation(person,(ushort)*(byte *)(person_animation_rows + person->model + 0x24))
        ;
      }
      *(byte *)&person->assignment = (byte)person->assignment | 0x80;
      uVar23 = (int)movement_types[person->physics].speed >> 2;
      if (uVar23 == 0) {
        uVar23 = 1;
      }
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      drawn = uVar22 >> 0xd | uVar22 * 0x80000;
      number = movement_types[person->physics].speed + (short)(drawn % uVar23);
      game_state.random = drawn;
      person->speed = number;
      if ((person->flags3 & 0x80000) != 0) {
        person->speed = number * 2;
      }
    }
    word = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    circle_size = 0;
    uVar22 = (word & 0xfe) * 2 | word & 0xfe00;
    object = object_by_id[(short)(&game_state.cells[0].first_object)[uVar22 * 2]];
    while (object != (T_object *)0x0) {
      if ((((object->class == 1) && (person->tribe == object->tribe)) && (object->state == 0x29))
         && ((object->substate == 3 || (object->substate == 4)))) {
        object->flags3 = object->flags3 | 0x10;
        circle_size = circle_size + 1;
      }
      object = object_by_id[object->cell_next];
    }
    if (circle_size == 0) {
      person->order_phase = 0;
    }
    else {
      spacing = 0x800 / circle_size;
      uVar31 = (uint)person->timer;
      center.x = (person->x & 0xfe00) + 0x100;
      center.y = (person->y & 0xfe00) + 0x100;
      center.height = person->height;
      other = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar22 * 2]];
      while (other != (T_person *)0x0) {
        if ((other->flags3 & 0x10) != 0) {
          other->flags3 = other->flags3 & 0xffffffef;
          uVar23 = other->flags2;
          other->flags2 = uVar23 | 0x200;
          other->flags2 = uVar23 | 0x200200;
          position = center;
          move_by_angle(&position,(ushort)uVar31,0x80);
          destination[0] = position.x;
          destination[1] = position.y;
          uVar23 = (int)(short)position.x - (int)(short)other->x;
          uVar22 = (int)uVar23 >> 0x1f;
          if (((int)((uVar23 ^ uVar22) - uVar22) < 0xc) &&
             (uVar23 = (int)(short)position.y - (int)(short)other->y, uVar22 = (int)uVar23 >> 0x1f,
             (int)((uVar23 ^ uVar22) - uVar22) < 0xc)) {
            other->speed = 0;
            uVar23 = (uint)(ushort)(center.x - other->x);
            uVar22 = (uint)(ushort)(center.y - other->y);
            if (0x7fff < uVar23) {
              uVar23 = uVar23 - 0x10000;
            }
            if (0x7fff < uVar22) {
              uVar22 = uVar22 - 0x10000;
            }
            word = calc_angle(uVar23,-uVar22);
            word = word & 0x7ff;
            release_route((T_object *)other);
            uVar23 = other->flags2;
            other->flags2 = uVar23 | 0x80;
            other->flags2 = uVar23 | 0x1080;
            other->turn_to_x = word;
            other->heading = word;
            if ((other->flags2 & 0x8000) == 0) {
              other->angle = word;
            }
            else {
              other->angle = word + 0x400 & 0x7ff;
            }
          }
          else {
            set_direct_person_destination(other,(uint *)destination);
            if (other->speed == 0) {
              uVar23 = (int)movement_types[other->physics].speed >> 2;
              if (uVar23 == 0) {
                uVar23 = 1;
              }
              uVar22 = game_state.random * 0x24a1 + 0x24df;
              drawn = uVar22 >> 0xd | uVar22 * 0x80000;
              number = (short)((int)movement_types[other->physics].speed + drawn % uVar23);
              game_state.random = drawn;
              other->speed = number;
              if ((other->flags3 & 0x80000) != 0) {
                other->speed = number * 2;
              }
            }
          }
          uVar31 = uVar31 + spacing & 0x7ff;
        }
        other = (T_person *)object_by_id[other->cell_next];
      }
      if (5 < circle_size) {
        person->substate = 5;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    if ((person->counter & 7) == 0) {
      person->timer = person->timer + 0x5b & 0x7ff;
    }
    value = person->order_phase - 1;
    person->order_phase = value;
    if ((char)value < '\x01') {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 4:
    cell = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    iVar21 = 0;
    poVar5 = (T_object *)0x0;
    for (object = object_by_id
                   [(short)(&game_state.cells[0].first_object)
                           [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
        object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
      poVar32 = poVar5;
      if (((object->class == 1) && (person->tribe == object->tribe)) &&
         ((object->state == 0x29 &&
          ((poVar32 = object, object->substate != 3 && (poVar32 = poVar5, object->substate == 4))
          )))) {
        iVar21 = iVar21 + 1;
      }
      poVar5 = poVar32;
    }
    if ((poVar5 != (T_object *)0x0) && (iVar21 < 7)) {
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        if (person->cargo == 0) {
          set_person_animation
                    (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x3f));
          person->frame = 0;
          person->frame_time = (short)draw_types[person->draw_type].frame_count;
        }
        else {
          set_person_animation
                    (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x24));
        }
        *(byte *)&person->assignment = (byte)person->assignment | 0x80;
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar22 >> 0xd | uVar22 * 0x80000;
        number = (short)((int)movement_types[person->physics].speed + game_state.random % uVar23);
        person->speed = number;
        if ((person->flags3 & 0x80000) != 0) {
          person->speed = number * 2;
        }
        if (poVar5 != (T_object *)0x0) {
          person->frame = poVar5->frame;
          person->frame_time = poVar5->frame_time;
        }
      }
    }
    else {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 5:
    wander = 0;
    bVar33 = (person->flags2 & 0x40000000) != 0;
    if (bVar33) {
      person->flags2 = person->flags2 & 0xbfffffff;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      drawn = uVar23 | uVar22 * 0x80000;
      game_state.random = drawn;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->timer = ((ushort)uVar23 & 0xff) + 0x100;
      person->link = 0;
    }
    collect = (uint)bVar33;
    old_mode = (uint)person->animation_mode;
    iVar21 = old_mode * 6;
    bVar33 = (person->assignment & 0x10) != 0;
    follow = (uint)celebration_chain_moves[iVar21 + 3];
    if (bVar33) {
      wander = (uint)celebration_chain_moves[iVar21 + 4];
      person->assignment = person->assignment & 0xffef;
      person->order_phase = celebration_chain_moves[iVar21];
    }
    value = person->order_phase - 1;
    person->order_phase = value;
    if ((char)value < '\x01') {
      value = celebration_chain_moves[iVar21 + 2];
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->animation_mode = value;
    }
    if (bVar33) {
      set_celebration_move(person,person->animation_mode);
    }
    if (wander != 0) {
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      uVar7 = (ulonglong)game_state.random;
      word = person->heading;
      drawn = game_state.random;
      release_route((T_object *)person);
      person->turn_to_x = (word + (short)(uVar7 % 0x471)) - 0x238 & 0x7ff;
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
    }
    chain_whole = 1;
    iVar21 = (int)person->link;
    ppVar9 = (T_person *)object_by_id[iVar21];
    other = person;
    while (follower = ppVar9, follower != (T_person *)0x0) {
      if ((follower->state != 0x29) || (follower->substate != 6)) {
        chain_whole = 0;
        break;
      }
      if (bVar33) {
        set_celebration_move(follower,(char)old_mode);
      }
      if (follow == 0) {
        uVar23 = (uint)(ushort)(other->x - follower->x);
        uVar22 = (uint)(ushort)(other->y - follower->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        word = calc_angle(uVar23,-uVar22);
        word = word & 0x7ff;
        release_route((T_object *)follower);
        uVar23 = follower->flags2;
        follower->flags2 = uVar23 | 0x80;
        follower->flags2 = uVar23 | 0x1080;
        follower->turn_to_x = word;
        follower->heading = word;
        if ((follower->flags2 & 0x8000) != 0) {
          word = word + 0x400 & 0x7ff;
        }
        follower->angle = word;
      }
      else {
        uVar23 = follower->flags2;
        follower->flags2 = uVar23 | 0x200;
        follower->flags2 = uVar23 | 0x200200;
        position.x = other->x;
        position.y = other->y;
        position.height = other->height;
        uVar23 = (uint)(ushort)(follower->x - other->x);
        uVar22 = (uint)(ushort)(follower->y - other->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        word = calc_angle(uVar23,-uVar22);
        move_by_angle(&position,word & 0x7ff,0x60);
        destination[0] = position.x;
        destination[1] = position.y;
        set_direct_person_destination(follower,(uint *)destination);
      }
      iVar21 = (int)follower->link;
      other = follower;
      ppVar9 = (T_person *)object_by_id[iVar21];
    }
    if (chain_whole == 0) {
      person->timer = 0;
    }
    else {
      if ((person->counter & 7) == 0) {
        collect = 1;
      }
      if (collect != 0) {
        last_cell = 0;
        other = person;
        while (other != (T_person *)0x0) {
          cell = CONCAT11((char)(other->y >> 8),(char)(other->x >> 8));
          uVar23 = (cell & 0xfe) * 2 | cell & 0xfe00;
          iVar21 = uVar23 * 4 + 0x8a03e4;
          if (last_cell != iVar21) {
            for (object = object_by_id[(short)(&game_state.cells[0].first_object)[uVar23 * 2]];
                last_cell = iVar21, object != (T_object *)0x0;
                object = object_by_id[object->cell_next]) {
              if ((((object->class == 1) && (person->tribe == object->tribe)) &&
                  (object->state == 0x29)) &&
                 (((value = object->substate, value == 1 || (value == 3)) ||
                  ((value == 4 || (value == 2)))))) {
                object->substate = 6;
                object->flags2 = object->flags2 | 0x40000000;
                *(ushort *)&object->field_0x72 = person->id;
                *(undefined2 *)&object->field_0x74 = 0;
              }
            }
          }
          iVar21 = (int)other->link;
          other = (T_person *)object_by_id[iVar21];
        }
      }
    }
    number = person->timer + -1;
    person->timer = number;
    if (number < 1) {
      person->flags2 = person->flags2 | 0x40000000;
      person->link = 0;
      person->substate = 1;
    }
    break;
  case 6:
    object = (T_object *)0x0;
    if (((person->target != 0) && (poVar5 = object_by_id[person->target], (poVar5->flags2 & 1) == 0)
        ) && (poVar5->class != 0)) {
      object = poVar5;
    }
    if ((object != (T_object *)0x0) && (object->substate != 5)) {
      object = (T_object *)0x0;
    }
    if ((person->flags2 & 0x40000000) == 0) {
LAB_004e23ac:
      if (object != (T_object *)0x0) break;
    }
    else {
      person->link = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      if (object != (T_object *)0x0) {
        if (*(short *)&object->field_0x74 == 0) {
          *(ushort *)&object->field_0x74 = person->id;
        }
        else {
          other = (T_person *)object_by_id[*(short *)&object->field_0x74];
          while( true ) {
            if ((other == (T_person *)0x0) || (person == other)) goto LAB_004e23ac;
            if (other->link == 0) break;
            other = (T_person *)object_by_id[other->link];
          }
          other->link = person->id;
        }
        goto LAB_004e23ac;
      }
    }
    person->link = 0;
    person->substate = 1;
    person->flags2 = person->flags2 | 0x40000000;
    person->target = 0;
    break;
  case 7:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      set_person_animation(person,person_animation_rows[person->model + 0x1b]);
    }
    if ((person->counter & 3) == 0) {
      other = game_state.tribes[person->tribe].shaman;
      if (other != (T_person *)0x0) {
        uVar23 = (uint)(ushort)(other->x - person->x);
        uVar22 = (uint)(ushort)(other->y - person->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        word = calc_angle(uVar23,-uVar22);
        release_route((T_object *)person);
        person->turn_to_x = word & 0x7ff;
        uVar23 = person->flags2;
        person->flags2 = uVar23 | 0x80;
        person->flags2 = uVar23 | 0x1080;
      }
    }
    if (person->vehicle == 0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
    break;
  case 8:
    uVar23 = person->flags2;
    if ((uVar23 & 0x40000000) != 0) {
      person->speed = 0;
      person->flags2 = uVar23 & 0xbfffffff;
      word = (person->cargo == 0) - 1 & 4;
      if (((person->flags2 & 0x80000) != 0) && (word = 0xc, (person->flags4 & 0x400) == 0)) {
        word = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)word * 9]);
      person->timer = 0;
    }
    number = person->timer + -1;
    person->timer = number;
    if (number < 1) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      drawn = uVar23 | uVar22 * 0x80000;
      game_state.random = drawn;
      person->timer = ((ushort)uVar23 & 0x1f) + 0x20;
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      uVar22 = game_state.random;
      release_route((T_object *)person);
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
      person->turn_to_x = (ushort)uVar22 & 0x7ff;
    }
  }
  return 0;
}
