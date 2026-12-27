#include "../original.h"

// 00518630
/* WARNING: Removing unreachable block (ram,0x0051875e) */
/* WARNING: Removing unreachable block (ram,0x00518db7) */
/* WARNING: Removing unreachable block (ram,0x00518a4b) */
/* WARNING: Removing unreachable block (ram,0x00518dc1) */
/* WARNING: Removing unreachable block (ram,0x0051890f) */
/* WARNING: Removing unreachable block (ram,0x00518a55) */
/* WARNING: Removing unreachable block (ram,0x0051876a) */
/* WARNING: Removing unreachable block (ram,0x00518919) */
/* Per-turn work of a meeting: two people face, run and shove until a fight starts */

void step_melee_encounter(T_melee_encounter *encounter)

{
  T_building *pbVar1;
  bool bVar2;
  bool bVar3;
  char cVar4;
  byte bVar5;
  ushort uVar6;
  short sVar7;
  uint uVar8;
  int iVar9;
  uint uVar10;
  T_person *person;
  ushort uVar11;
  T_person *ppVar12;
  T_person *person_00;
  T_person *ppVar13;
  T_building *local_28;
  uint local_24;
  int local_20;
  struct __attribute__((packed)) { undefined4 local_1c; uint local_18; uint local_14; short local_10; short local_e; ushort local_c; ushort local_a; T_position local_8; char tail[2]; } frame_1c;

  person = (T_person *)0x0;
  bVar2 = false;
  bVar3 = false;
  if (((encounter->attacker != 0) &&
      (ppVar13 = (T_person *)object_by_id[encounter->attacker], (ppVar13->flags2 & 1) == 0)) &&
     (ppVar13->class != 0)) {
    person = ppVar13;
  }
  ppVar13 = (T_person *)0x0;
  if (((encounter->defender != 0) &&
      (ppVar12 = (T_person *)object_by_id[encounter->defender], (ppVar12->flags2 & 1) == 0)) &&
     (ppVar12->class != 0)) {
    ppVar13 = ppVar12;
  }
  if ((person != (T_person *)0x0) && (ppVar13 != (T_person *)0x0)) {
    if (ppVar13->tribe != person->tribe) {
      if ((player_tribe == person->tribe) || (player_tribe == ppVar13->tribe)) {
        combat_mood = 2;
      }
      local_20 = 0;
      do {
        if (bVar2) goto LAB_00518f5c;
        ppVar12 = person;
        person_00 = ppVar13;
        if (local_20 == 0) {
          ppVar12 = ppVar13;
          person_00 = person;
        }
        if (person_00->state == 0x1d) {
          bVar5 = person_00->substate;
          if ((bVar5 == 0) || (3 < bVar5)) {
            switch(bVar5) {
            case 4:
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->timer = 0x28;
                stop_person_movement(person_00);
                local_24 = (uint)(ushort)(ppVar12->x - person_00->x);
                uVar8 = (uint)(ushort)(ppVar12->y - person_00->y);
                if (0x7fff < local_24) {
                  local_24 = local_24 - 0x10000;
                }
                if (0x7fff < uVar8) {
                  uVar8 = uVar8 - 0x10000;
                }
                uVar6 = calc_angle(local_24,-uVar8);
                release_route((T_object *)person_00);
                uVar8 = person_00->flags2;
                person_00->flags2 = uVar8 | 0x80;
                person_00->flags2 = uVar8 | 0x1080;
                person_00->turn_to_x = uVar6 & 0x7ff;
              }
              step_person_idle_gesture(person_00,8);
              if (person_00->timer < 1) goto LAB_00518f33;
              break;
            case 5:
            case 8:
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->timer = 0x28;
                start_running(person_00);
              }
              set_direct_person_destination(person_00,(uint *)&ppVar12->x);
              sVar7 = person_00->timer + -1;
              person_00->timer = sVar7;
              if (sVar7 < 1) goto LAB_00518f33;
              uVar8 = (int)(short)ppVar12->x - (int)(short)person_00->x;
              uVar10 = (int)uVar8 >> 0x1f;
              if (((int)((uVar8 ^ uVar10) - uVar10) < 0x13b) &&
                 (uVar8 = (int)(short)ppVar12->y - (int)(short)person_00->y,
                 uVar10 = (int)uVar8 >> 0x1f, (int)((uVar8 ^ uVar10) - uVar10) < 0x13b)) {
                if (((byte)game_state.game_flags & 0x40) == 0) {
                  if (person_00->substate == 8) {
                    if (ppVar13->substate == 4) {
                      bVar3 = true;
                    }
                  }
                  else if (ppVar12->substate == 4) {
                    person->substate = 6;
                    person->flags2 = person->flags2 | 0x40000000;
                  }
                }
                else {
                  bVar3 = true;
                }
              }
              break;
            case 6:
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->speed = 0;
                set_person_animation_row(person_00,10);
                person_00->timer =
                     (draw_types[person_00->draw_type].step + 1) *
                     (ushort)animation_directions[(short)person_00->sprite].frame_count;
                uVar8 = (uint)(ushort)(ppVar12->x - person_00->x);
                uVar10 = (uint)(ushort)(ppVar12->y - person_00->y);
                if (0x7fff < uVar8) {
                  uVar8 = uVar8 - 0x10000;
                }
                if (0x7fff < uVar10) {
                  uVar10 = uVar10 - 0x10000;
                }
                uVar6 = calc_angle(uVar8,-uVar10);
                uVar6 = uVar6 & 0x7ff;
                if ((person_00->flags2 & 0x80) != 0) {
                  person_00->turn_to_x = uVar6;
                }
                person_00->heading = uVar6;
                if ((person_00->flags2 & 0x8000) == 0) {
                  person_00->angle = uVar6;
                }
                else {
                  person_00->angle = uVar6 + 0x400 & 0x7ff;
                }
                release_route((T_object *)person_00);
                uVar8 = person_00->flags2;
                person_00->flags2 = uVar8 | 0x80;
                person_00->flags2 = uVar8 | 0x1080;
                person_00->turn_to_x = uVar6;
              }
              sVar7 = person_00->timer + -1;
              person_00->timer = sVar7;
              if (sVar7 == 2) {
                ppVar13->substate = 7;
                ppVar13->flags2 = ppVar13->flags2 | 0x40000000;
              }
              if (person_00->timer < 1) {
                play_sound(person_00,0xd,0);
                person_00->substate = 8;
                person_00->flags2 = person_00->flags2 | 0x40000000;
              }
              break;
            case 7:
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->timer = 2;
                uVar8 = person_00->flags2;
                person_00->flags2 = uVar8 | 0x2000;
                person_00->flags2 = uVar8 | 0x82000;
                person_00->flags4 = person_00->flags4 | 0x2000;
                person_00->flags3 = person_00->flags3 | 0x8000000;
                set_person_animation(person_00,person_animation_rows[person_00->model + 99]);
                uVar8 = (uint)(ushort)(ppVar12->x - person_00->x);
                uVar10 = (uint)(ushort)(ppVar12->y - person_00->y);
                if (0x7fff < uVar8) {
                  uVar8 = uVar8 - 0x10000;
                }
                if (0x7fff < uVar10) {
                  uVar10 = uVar10 - 0x10000;
                }
                uVar6 = calc_angle(uVar8,-uVar10);
                uVar11 = (ushort)(uVar6 & 0x7ff);
                if ((person_00->flags2 & 0x80) != 0) {
                  person_00->turn_to_x = uVar11;
                }
                person_00->heading = uVar11;
                if ((person_00->flags2 & 0x8000) == 0) {
                  person_00->angle = uVar11;
                }
                else {
                  person_00->angle = uVar11 + 0x400 & 0x7ff;
                }
                release_route((T_object *)person_00);
                uVar8 = person_00->flags2;
                person_00->flags2 = uVar8 | 0x80;
                person_00->flags2 = uVar8 | 0x1080;
                person_00->turn_to_x = uVar11;
                uVar8 = game_state.random * 0x24a1 + 0x24df;
                frame_1c.local_14 = uVar8 >> 0xd | uVar8 * 0x80000;
                uVar8 = frame_1c.local_14 * 0x24a1 + 0x24df;
                game_state.random = uVar8 >> 0xd | uVar8 * 0x80000;
                frame_1c.local_18 = game_state.random;
                ground_velocity(&person_00->push_x,(T_position *)&person_00->x,
                                game_state.random % 100 + 100,
                                (uVar6 & 0x7ff) + frame_1c.local_14 % 0x2aa + 0x2ab & 0x7ff);
              }
              if (person_00->timer < 1) {
                if ((person_00->flags2 & 0x80000) == 0) {
                  person_00->substate = 4;
                  person_00->flags2 = person_00->flags2 | 0x40000000;
                }
              }
              else {
                sVar7 = person_00->timer + -1;
                person_00->timer = sVar7;
                if (sVar7 == 0) {
                  stop_person_movement(person_00);
                }
              }
            }
          }
          else {
            local_28 = (T_building *)0x0;
            uVar6 = encounter->building;
            if (((uVar6 != 0) &&
                (pbVar1 = (T_building *)object_by_id[uVar6], (pbVar1->flags2 & 1) == 0)) &&
               (pbVar1->class != 0)) {
              local_28 = pbVar1;
            }
            if ((local_28 == (T_building *)0x0) || (local_28->class != 2)) goto LAB_00518f33;
            person_00->work_target = uVar6;
            bVar5 = person_00->substate;
            if (bVar5 == 1) {
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->animation_mode = 0x1f;
                *(byte *)&person_00->assignment = (byte)person_00->assignment | 0x10;
                person_00->timer = 100;
              }
              person_00->flags2 = person_00->flags2 & 0xfdffffff;
              sVar7 = person_00->timer + -1;
              person_00->timer = sVar7;
              if (sVar7 < 0) goto LAB_00518f33;
              cVar4 = approach_building_inside(person_00);
              if (cVar4 != '\0') {
                person_00->substate = 2;
                person_00->flags2 = person_00->flags2 | 0x40000000;
              }
            }
            else if (bVar5 == 2) {
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                person_00->animation_mode = 4;
                *(byte *)&person_00->assignment = (byte)person_00->assignment | 0x10;
                person_00->timer = 100;
                building_inside_point(local_28,(short *)&frame_1c.local_c);
                frame_1c.local_8.height = 0;
                frame_1c.local_8.x = frame_1c.local_c;
                frame_1c.local_8.y = frame_1c.local_a;
                iVar9 = calc_point_height(frame_1c.local_c,frame_1c.local_a);
                frame_1c.local_8.height = (short)iVar9;
                move_object((T_object *)person_00,&frame_1c.local_8);
              }
              cVar4 = step_person_wait(person_00);
              if (cVar4 != '\0') goto LAB_00518f33;
              if (ppVar12->substate == 2) {
                person->substate = 3;
                person->flags2 = person->flags2 | 0x40000000;
                ppVar13->substate = 3;
                ppVar13->flags2 = ppVar13->flags2 | 0x40000000;
              }
            }
            else if ((bVar5 == 3) && (local_20 != 0)) {
              if ((person_00->flags2 & 0x40000000) != 0) {
                person_00->flags2 = person_00->flags2 & 0xbfffffff;
                building_outside_point(local_28,(short *)&frame_1c.local_1c);
                building_inside_point(local_28,&frame_1c.local_10);
                uVar8 = person->flags4 & 0xfffefff8;
                person->flags4 = uVar8;
                person->flags4 = uVar8 | 4;
                uVar8 = ppVar13->flags4 & 0xfffefff8;
                ppVar13->flags4 = uVar8;
                ppVar13->flags4 = uVar8 | 4;
                set_direct_person_destination(person,&frame_1c.local_1c);
                stop_person_movement(person);
                ppVar13->flags2 = ppVar13->flags2 | 0x8000;
                uVar8 = (uint)(ushort)((short)frame_1c.local_1c - frame_1c.local_10);
                uVar10 = (uint)(ushort)(PART(frame_1c.local_1c,2,2) - frame_1c.local_e);
                if (0x7fff < uVar8) {
                  uVar8 = uVar8 - 0x10000;
                }
                if (0x7fff < uVar10) {
                  uVar10 = uVar10 - 0x10000;
                }
                uVar6 = calc_angle(uVar8,-uVar10);
                uVar6 = uVar6 & 0x7ff;
                if ((ppVar13->flags2 & 0x80) != 0) {
                  ppVar13->turn_to_x = uVar6;
                }
                ppVar13->heading = uVar6;
                if ((ppVar13->flags2 & 0x8000) != 0) {
                  uVar6 = uVar6 + 0x400 & 0x7ff;
                }
                ppVar13->angle = uVar6;
                ppVar13->timer = 6;
                ppVar13->order_phase = 100;
                ppVar13->speed = 0;
              }
              uVar6 = CONCAT11((char)(ppVar13->y >> 8),(char)(ppVar13->x >> 8));
              if ((*(byte *)((int)&game_state.cells[0].flags +
                            ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 1) & 2) != 0) {
                ppVar13->flags2 = ppVar13->flags2 | 0x80000;
                ppVar13->flags3 = ppVar13->flags3 | 0x8000000;
                ppVar13->flags4 = ppVar13->flags4 | 0x2000;
                set_person_animation(ppVar13,person_animation_rows[ppVar13->model + 99]);
                ppVar13->flags2 = ppVar13->flags2 | 0x8000;
                ground_velocity(&ppVar13->push_x,(T_position *)&ppVar13->x,
                                (int)(char)ppVar13->order_phase,(int)(short)ppVar13->heading);
                if (('\'' < (char)ppVar13->order_phase) &&
                   (iVar9 = (char)ppVar13->order_phase * 0xc,
                   bVar5 = (byte)((int)(iVar9 + (iVar9 >> 0x1f & 0xfU)) >> 4),
                   ppVar13->order_phase = bVar5, (char)bVar5 < '\x1e')) {
                  ppVar13->order_phase = 0x1e;
                }
              }
              if ((ppVar13->timer != 0) &&
                 (sVar7 = ppVar13->timer + -1, ppVar13->timer = sVar7, sVar7 == 0)) {
                person->flags4 = person->flags4 & 0xfffefff8;
                person->substate = 5;
                person->flags2 = person->flags2 | 0x40000000;
              }
              if ((ppVar13->flags2 & 0x80000) == 0) {
                if (ppVar13->timer != 0) {
                  person->flags4 = person->flags4 & 0xfffefff8;
                  person->substate = 5;
                  person->flags2 = person->flags2 | 0x40000000;
                }
                ppVar13->flags4 = ppVar13->flags4 & 0xfffefff8;
                ppVar13->flags2 = ppVar13->flags2 & 0xffff7fff;
                ppVar13->substate = 4;
                ppVar13->flags2 = ppVar13->flags2 | 0x40000000;
              }
            }
          }
        }
        else {
LAB_00518f33:
          bVar2 = true;
        }
        local_20 = local_20 + 1;
      } while (local_20 < 2);
      goto LAB_00518f4e;
    }
  }
  bVar2 = true;
LAB_00518f4e:
  if ((bVar2) || (bVar3)) {
LAB_00518f5c:
    if (person != (T_person *)0x0) {
      person->fight = 0;
    }
    if (ppVar13 != (T_person *)0x0) {
      ppVar13->fight = 0;
    }
    remove_object((T_object *)encounter);
    if (bVar3) {
      start_fight(person,ppVar13);
    }
  }
  return;
}
