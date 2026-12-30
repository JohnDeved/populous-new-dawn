#include "../original.h"

// 0043bcc0
/* WARNING: Removing unreachable block (ram,0x0043c12a) */
/* WARNING: Removing unreachable block (ram,0x0043c134) */
/* Order 27: walk to a worship site and pray */

char step_worship_order(T_person *person)

{
  short *psVar1;
  ushort uVar2;
  T_object *poVar3;
  T_person *ppVar4;
  byte bVar5;
  bool bVar6;
  bool bVar7;
  ushort uVar8;
  uint uVar9;
  int iVar10;
  T_object *poVar11;
  uint uVar12;
  char local_23;
  undefined2 local_22;
  undefined2 local_20;
  undefined2 local_1e;
  undefined8 local_1c;
  struct __attribute__((packed)) { uint local_10; int local_c; int local_8; char local_4[4]; } frame_10;

  bVar7 = false;
  local_23 = '\0';
  uVar9 = person->flags2;
  bVar5 = person->substate;
  person->flags2 = uVar9 & 0xffdfffff;
  switch(bVar5) {
  case 0:
    if ((uVar9 & 0x40000000) != 0) {
      poVar11 = (T_object *)0x0;
      person->flags2 = uVar9 & 0xbfdfffff;
      if (((person->target != 0) &&
          (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar11 = poVar3;
      }
      if (poVar11 != (T_object *)0x0) {
        bVar7 = true;
        worship_approach_point(poVar11,(T_position *)&local_1c);
        set_planned_person_destination(person,&local_1c);
        start_walking(person);
      }
    }
    if ((person->counter & 3) == 0) {
      bVar7 = true;
    }
    if (((bVar7) &&
        (uVar9 = (int)(short)person->goal_x - (int)(short)person->x, uVar12 = (int)uVar9 >> 0x1f,
        (int)((uVar9 ^ uVar12) - uVar12) < 0x638)) &&
       (uVar9 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar9 >> 0x1f,
       (int)((uVar9 ^ uVar12) - uVar12) < 0x638)) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 1:
    if ((uVar9 & 0x40000000) != 0) {
      person->animation_mode = 0;
      person->flags2 = uVar9 & 0xbfdfffff;
      poVar11 = object_by_id[(short)person->target];
      bVar5 = find_worship_place(poVar11,person,(uint *)&local_1c,(uint *)frame_10.local_4);
      person->animation_mode = bVar5;
      if ((person->flags4 & 0x10000000) == 0) {
        if (bVar5 == 0) {
          local_23 = '\x01';
        }
        else {
          if (bVar5 == 1) {
            poVar11->reaction_duration = 0x10;
            poVar11->reaction_timer = frame_10.local_4[0] + 1U;
            if (0x31 < (byte)(frame_10.local_4[0] + 1U)) {
              poVar11->reaction_timer = 0;
            }
          }
          start_walking(person);
LAB_0043be49:
          set_planned_person_destination(person,&local_1c);
        }
      }
      else {
        poVar11 = (T_object *)0x0;
        if (((person->target != 0) &&
            (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar11 = poVar3;
        }
        if (poVar11 != (T_object *)0x0) {
          worship_approach_point(poVar11,(T_position *)&local_1c);
          goto LAB_0043be49;
        }
      }
    }
    if (((person->vehicle != 0) &&
        (uVar9 = (int)(short)person->goal_x - (int)(short)person->x, uVar12 = (int)uVar9 >> 0x1f,
        (int)((uVar9 ^ uVar12) - uVar12) < 0x238)) &&
       (uVar9 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar9 >> 0x1f,
       (int)((uVar9 ^ uVar12) - uVar12) < 0x238)) {
      leave_vehicle(person,'\0');
    }
    uVar9 = person->flags2;
    person->flags2 = uVar9 | 0x200000;
    if ((person->flags4 & 0x10000000) != 0) {
      return local_23;
    }
    if ((person->counter & 1) != 0) {
      return local_23;
    }
    frame_10.local_8 = (int)(short)person->x;
    uVar8 = person->turn_to_x;
    uVar12 = (short)uVar8 - frame_10.local_8 >> 0x1f;
    if (0x437 < (int)(((short)uVar8 - frame_10.local_8 ^ uVar12) - uVar12)) {
      return local_23;
    }
    frame_10.local_c = (int)(short)person->y;
    uVar2 = person->turn_to_y;
    uVar12 = (short)uVar2 - frame_10.local_c >> 0x1f;
    if (0x437 < (int)(((short)uVar2 - frame_10.local_c ^ uVar12) - uVar12)) {
      return local_23;
    }
    if (person->animation_mode == 1) {
      bVar7 = false;
      local_1e = CONCAT11((char)(uVar2 >> 8),(char)(uVar8 >> 8));
      for (ppVar4 = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_1e & 0xfe) * 2 | local_1e & 0xfe00) * 2]];
          ppVar4 != (T_person *)0x0; ppVar4 = (T_person *)object_by_id[ppVar4->cell_next]) {
        if (((ppVar4->class == 1) && (ppVar4->speed == 0)) &&
           ((ppVar4 != person && ((ppVar4->x == uVar8 && (ppVar4->y == uVar2)))))) {
          bVar7 = true;
          break;
        }
      }
      bVar6 = true;
      if (!bVar7) goto LAB_0043bf7a;
    }
    else {
LAB_0043bf7a:
      bVar6 = false;
    }
    if (bVar6) {
      person->substate = 1;
      person->flags2 = uVar9 | 0x40200000;
    }
    else {
      uVar9 = (short)person->goal_x - frame_10.local_8;
      uVar12 = (int)uVar9 >> 0x1f;
      if ((0xb < (int)((uVar9 ^ uVar12) - uVar12)) ||
         (uVar9 = (short)person->goal_y - frame_10.local_c, uVar12 = (int)uVar9 >> 0x1f, bVar7 = true,
         0xb < (int)((uVar9 ^ uVar12) - uVar12))) {
        bVar7 = false;
      }
      if (bVar7) {
        local_20 = CONCAT11((char)(object_by_id[(short)person->target]->y >> 8),
                            (char)(object_by_id[(short)person->target]->x >> 8));
        for (poVar11 = object_by_id
                       [(short)(&game_state.cells[0].first_object)
                               [((local_20 & 0xfe) * 2 | local_20 & 0xfe00) * 2]];
            poVar11 != (T_object *)0x0; poVar11 = object_by_id[poVar11->cell_next]) {
          if ((((poVar11->class == 6) && (poVar11->model == 6)) &&
              (((poVar11->field_0x6d & 0x10) != 0 || (poVar11->field_0x68 == '\x03')))) &&
             (person->model != 7)) {
            local_23 = '\x01';
            PART(local_1c,4,2) = person->x;
            PART(local_1c,6,2) = person->y;
            local_22 = CONCAT11((char)((ushort)PART(local_1c,6,2) >> 8),
                                (char)((ushort)PART(local_1c,4,2) >> 8));
            uVar9 = (local_22 & 0xfe) * 2 | local_22 & 0xfe00;
            if ((*(byte *)((int)&game_state.cells[0].flags + uVar9 * 4 + 1) & 2) != 0) {
              building_outside_point
                        ((T_building *)
                         object_by_id[(&game_state.cells[0].building)[uVar9 * 2] & 0x3ff],
                         (short *)((int)&local_1c + 4));
            }
            set_person_anchor(person,(ushort *)((int)&local_1c + 4));
          }
        }
        if (local_23 == '\0') {
          person->substate = 2;
          person->flags2 = person->flags2 | 0x40000000;
          move_object((T_object *)person,(T_position *)&person->turn_to_x);
          iVar10 = calc_point_height(person->x,person->y);
          person->height = (short)iVar10;
          person->velocity_x = 0;
          person->velocity_height = 0;
          person->flags2 = person->flags2 & 0xffdfffff;
          person->velocity_y = 0;
          person->speed = 0;
          poVar11 = object_by_id[(short)person->target];
          uVar9 = (uint)(ushort)(poVar11->x - person->x);
          uVar12 = (uint)(ushort)(poVar11->y - person->y);
          if (0x7fff < uVar9) {
            uVar9 = uVar9 - 0x10000;
          }
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          uVar8 = calc_angle(uVar9,-uVar12);
          release_route((T_object *)person);
          person->turn_to_x = uVar8 & 0x7ff;
          uVar9 = person->flags2;
          person->flags2 = uVar9 | 0x80;
          person->flags2 = uVar9 | 0x1080;
          worship_approach_point(poVar11,(T_position *)&local_1c);
          frame_10.local_10 = (uint)local_1c;
          iVar10 = cell_at_point(&frame_10.local_10);
          if ((*(byte *)(iVar10 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[*(ushort *)(iVar10 + 8) & 0x3ff],(short *)&frame_10.local_10)
            ;
          }
          set_person_anchor(person,(ushort *)&frame_10.local_10);
        }
      }
    }
    break;
  case 2:
  case 3:
    if (bVar5 == 2) {
      if ((person->model != 7) && ((person->flags4 & 0x10) == 0)) {
        play_sound(person,0x52,0);
      }
      uVar9 = person->flags2;
      if ((uVar9 & 0x40000000) == 0) {
        if ((person->frame_time == 0) &&
           ((int)(animation_directions[(short)person->sprite].frame_count - 1) <= (int)(uint)person->frame
           )) {
          person->substate = 3;
          person->flags2 = uVar9 | 0x40000000;
        }
      }
      else {
        person->flags2 = uVar9 & 0xbfffffff;
        set_person_animation(person,person_animation_rows[person->model + 0x1b]);
        person->frame_time = 0;
        person->frame = 0;
        person->render_flags = person->render_flags & 0xfffd;
      }
    }
    else if (bVar5 == 3) {
      if ((uVar9 & 0x40000000) != 0) {
        *(byte *)&person->render_flags = (byte)person->render_flags | 2;
        person->frame_time = 1;
        person->frame = 0;
        person->flags2 = uVar9 & 0xbfdfffff;
        uVar12 = cosmetic_random * 0x24a1 + 0x24df;
        uVar9 = uVar12 >> 0xd;
        cosmetic_random = uVar9 | uVar12 * 0x80000;
        person->timer = ((ushort)uVar9 & 0xf) + 8;
      }
      psVar1 = &person->timer;
      *psVar1 = *psVar1 + -1;
      if (*psVar1 == 0) {
        person->substate = 2;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    if (((person->flags2 & 0x2004) != 0) || (person->speed != 0)) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  return local_23;
}
