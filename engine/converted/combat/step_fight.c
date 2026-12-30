#include "../original.h"

// 00518fb0
/* WARNING: Removing unreachable block (ram,0x0051928d) */
/* WARNING: Removing unreachable block (ram,0x00519574) */
/* WARNING: Removing unreachable block (ram,0x00519297) */
/* WARNING: Removing unreachable block (ram,0x0051957e) */
/* Per-turn work of a fight: move fighters to their places, choose blows and end it */

void step_fight(T_fight *fight)

{
  int *piVar1;
  T_person *person;
  T_person *ppVar2;
  T_object *poVar3;
  bool bVar4;
  byte bVar5;
  char cVar6;
  ushort uVar7;
  uint uVar8;
  uint uVar9;
  int iVar10;
  uint uVar11;
  int iVar12;
  short sVar13;
  T_person *ppVar14;
  ushort *puVar15;
  T_object *poVar16;
  undefined4 uVar17;
  struct __attribute__((packed)) { byte local_4b; char local_4a; char local_49; undefined8 local_48; int local_40; uint local_3c; uint local_38; uint local_34; uint local_30; uint local_2c; int * local_28; uint local_24; T_position local_20; char gap_18[2]; int local_18[6]; } frame_4b;

  frame_4b.local_4a = '\0';
  frame_4b.local_49 = '\0';
  uVar9 = *(uint *)&fight->field_0x10;
  if (((uVar9 & 0x100000) != 0) && (fight->field_0x2a != '\n')) {
    if ((fight->field_0x2e & 1) == 0) {
      if (fight->attackers == 0) {
        *(uint *)&fight->field_0x10 = uVar9 & 0xffefffff;
        *(uint *)&fight->field_0x10 = uVar9 & 0xffcfffff;
      }
      else {
        fight->attackers = fight->attackers - 1;
      }
    }
    if ((fight->reaction_duration != 0) &&
       (bVar5 = fight->reaction_duration - 1, fight->reaction_duration = bVar5, bVar5 == 0)) {
      fight->attackers = 0;
      uVar9 = *(uint *)&fight->field_0x10;
      *(uint *)&fight->field_0x10 = uVar9 & 0xffdfffff;
      *(uint *)&fight->field_0x10 = uVar9 & 0xffcfffff;
    }
  }
  cVar6 = clean_fight_roster(fight,frame_4b.local_18);
  if (cVar6 == '\0') {
    frame_4b.local_4a = '\x01';
  }
  else {
    fight_center(fight,frame_4b.local_18,&frame_4b.local_24,&frame_4b.local_4b);
    iVar10 = frame_4b.local_18[frame_4b.local_4b];
    if (fight->centre != frame_4b.local_24) {
      fight->centre = (ushort)frame_4b.local_24;
      move_object((T_object *)fight,(T_position *)(iVar10 + 0x3d));
      *(ushort *)&fight->field_0x26 = *(short *)&fight->field_0x26 + 0x400U & 0x7ff;
    }
    if (frame_4b.local_4b != 0) {
      uVar9 = (uint)frame_4b.local_4b;
      frame_4b.local_4b = 0;
      iVar10 = frame_4b.local_18[uVar9];
      frame_4b.local_18[uVar9] = frame_4b.local_18[0];
      frame_4b.local_18[0] = iVar10;
    }
    if (((fight->field_0x2e & 0x1f) == 0) &&
       (uVar8 = game_state.random * 0x24a1 + 0x24df, uVar9 = uVar8 >> 0xd,
       frame_4b.local_38 = uVar9 | uVar8 * 0x80000, game_state.random = frame_4b.local_38, (uVar9 & 1) == 0)) {
      uVar9 = frame_4b.local_38 * 0x24a1 + 0x24df;
      frame_4b.local_2c = uVar9 >> 0xd | uVar9 * 0x80000;
      uVar9 = frame_4b.local_2c % 0x155 + 0x71;
      sVar13 = (short)uVar9;
      if ((uVar9 & 1) != 0) {
        sVar13 = -sVar13;
      }
      game_state.random = frame_4b.local_2c;
      *(ushort *)&fight->field_0x26 = *(short *)&fight->field_0x26 + sVar13 & 0x7ff;
    }
    relocate_fight(fight,0);
    frame_4b.local_28 = frame_4b.local_18;
    frame_4b.local_40 = (int)fight->count;
    PART(frame_4b.local_48,4,4) = 0;
    if (0 < frame_4b.local_40) {
      do {
        person = (T_person *)*frame_4b.local_28;
        if (person->state == 0x19) {
          if (person->tribe == player_tribe) {
            combat_mood = 2;
          }
          if (person->substate == 0) {
            start_walking(person);
            fight_place((ushort *)&frame_4b.local_48,(T_person *)fight,(char)PART(frame_4b.local_48,4,4));
            uVar9 = (int)(short)(ushort)frame_4b.local_48 - (int)(short)person->x;
            uVar8 = (int)uVar9 >> 0x1f;
            if ((0xb < (int)((uVar9 ^ uVar8) - uVar8)) ||
               (uVar9 = (int)(short)PART(frame_4b.local_48,2,2) - (int)(short)person->y,
               uVar8 = (int)uVar9 >> 0x1f, bVar4 = true, 0xb < (int)((uVar9 ^ uVar8) - uVar8))) {
              bVar4 = false;
            }
            if (bVar4) {
              frame_4b.local_20.height = 0;
              frame_4b.local_20.x = (ushort)frame_4b.local_48;
              frame_4b.local_20.y = PART(frame_4b.local_48,2,2);
              iVar10 = calc_point_height((ushort)frame_4b.local_48,PART(frame_4b.local_48,2,2));
              frame_4b.local_20.height = (short)iVar10;
              move_object((T_object *)person,&frame_4b.local_20);
              person->substate = 1;
              person->flags2 = person->flags2 | 0x40000000;
            }
            else {
              set_direct_person_destination(person,(uint *)&frame_4b.local_48);
            }
          }
          if (person->substate != 1) goto LAB_0051947e;
          if ((person->flags2 & 0x40000000) != 0) {
            person->flags2 = person->flags2 & 0xbfffffff;
            stop_person_movement(person);
            if (PART(frame_4b.local_48,4,4) != 0) {
              uVar9 = (uint)(ushort)(*(short *)&fight->field_0x3d - person->x);
              uVar8 = (uint)(ushort)(*(short *)&fight->field_0x3f - person->y);
              if (0x7fff < uVar9) {
                uVar9 = uVar9 - 0x10000;
              }
              if (0x7fff < uVar8) {
                uVar8 = uVar8 - 0x10000;
              }
              uVar7 = calc_angle(uVar9,-uVar8);
              uVar7 = uVar7 & 0x7ff;
              if ((person->flags2 & 0x80) != 0) {
                person->turn_to_x = uVar7;
              }
              person->heading = uVar7;
              if ((person->flags2 & 0x8000) == 0) {
                person->angle = uVar7;
              }
              else {
                person->angle = uVar7 + 0x400 & 0x7ff;
              }
              release_route((T_object *)person);
              uVar9 = person->flags2;
              person->flags2 = uVar9 | 0x80;
              person->flags2 = uVar9 | 0x1080;
              person->turn_to_x = uVar7;
            }
          }
          fight_place((ushort *)&frame_4b.local_48,(T_person *)fight,(char)PART(frame_4b.local_48,4,4));
          uVar9 = (int)(short)(ushort)frame_4b.local_48 - (int)(short)person->x;
          uVar8 = (int)uVar9 >> 0x1f;
          if ((0xb < (int)((uVar9 ^ uVar8) - uVar8)) ||
             (uVar9 = (int)(short)PART(frame_4b.local_48,2,2) - (int)(short)person->y, uVar8 = (int)uVar9 >> 0x1f
             , bVar4 = true, 0xb < (int)((uVar9 ^ uVar8) - uVar8))) {
            bVar4 = false;
          }
          if (bVar4) {
            uVar8 = game_state.random * 0x24a1 + 0x24df;
            uVar9 = uVar8 >> 0xd;
            frame_4b.local_3c = uVar9 | uVar8 * 0x80000;
            iVar10 = 0;
            uVar8 = uVar9 & 0xf;
            game_state.random = frame_4b.local_3c;
            if (PART(frame_4b.local_48,4,4) == 0) {
              uVar11 = frame_4b.local_3c * 0x24a1 + 0x24df;
              game_state.random = uVar11 >> 0xd | uVar11 * 0x80000;
              iVar10 = game_state.random % (frame_4b.local_40 - 1U) + 1;
              frame_4b.local_30 = game_state.random;
            }
            piVar1 = frame_4b.local_18 + iVar10;
            iVar12 = *piVar1;
            if ((*(char *)(iVar12 + 0x2c) == '\x19') && (*(char *)(iVar12 + 0x2d) == '\x01')) {
              person->target = *(ushort *)(iVar12 + 0x24);
              bVar5 = 2;
              if (person->model == 7) {
                if (6 < uVar8) {
                  bVar5 = 4;
                }
              }
              else if (4 < uVar8) {
                bVar5 = (uVar8 < 0xe) + 3;
              }
              person->substate = bVar5;
              goto LAB_00519477;
            }
            if (uVar8 < 4) {
              fight_place((ushort *)&frame_4b.local_48,(T_person *)fight,(char)iVar10);
              iVar10 = calc_squared_distance_toroidal
                                 ((T_position *)(*piVar1 + 0x3d),(T_position *)&frame_4b.local_48);
              if (iVar10 < 0x1fa40) {
                iVar10 = *piVar1;
                if (*(char *)(iVar10 + 0x2c) == '\x19') {
                  if (frame_4b.local_40 < 3) goto LAB_0051947e;
                  person->target = *(ushort *)(iVar10 + 0x24);
                  person->substate = ((uVar9 & 1) == 0) + 3;
                }
                else {
                  person->target = *(ushort *)(iVar10 + 0x24);
                  person->substate = 4;
                }
                goto LAB_00519477;
              }
            }
          }
          else {
            person->substate = 0;
LAB_00519477:
            person->flags2 = person->flags2 | 0x40000000;
          }
LAB_0051947e:
          switch(person->substate) {
          case 2:
          case 3:
          case 4:
            if ((person->flags2 & 0x40000000) != 0) {
              person->flags2 = person->flags2 & 0xbfffffff;
              person->speed = 0;
              bVar5 = person->substate;
              if (bVar5 == 2) {
                set_person_animation_row(person,10);
              }
              else if (bVar5 == 3) {
                set_person_animation_row(person,8);
              }
              else if (bVar5 == 4) {
                set_person_animation_row(person,0x10);
                person->frame = 0;
                person->frame_time = 1;
              }
              ppVar14 = (T_person *)0x0;
              person->frame = 0;
              person->frame_time = 1;
              person->timer =
                   (draw_types[person->draw_type].step + 1) *
                   (ushort)animation_directions[(short)person->sprite].frame_count;
              if (((person->target != 0) &&
                  (ppVar2 = (T_person *)object_by_id[person->target], (ppVar2->flags2 & 1) == 0)) &&
                 (ppVar2->class != 0)) {
                ppVar14 = ppVar2;
              }
              if (ppVar14 != (T_person *)0x0) {
                uVar9 = (uint)(ushort)(person->x - ppVar14->x);
                uVar8 = (uint)(ushort)(person->y - ppVar14->y);
                if (0x7fff < uVar9) {
                  uVar9 = uVar9 - 0x10000;
                }
                if (0x7fff < uVar8) {
                  uVar8 = uVar8 - 0x10000;
                }
                uVar7 = calc_angle(uVar9,-uVar8);
                uVar7 = uVar7 & 0x7ff;
                melee_damage(ppVar14,person,person->substate == 4);
                if ((ppVar14->state == 0x19) && (ppVar14->substate == 1)) {
                  bVar5 = 6;
                  if ((ppVar14->model != 7) &&
                     ((((byte)game_state.game_flags & 0x40) == 0 && (person->substate == 2)))) {
                    bVar5 = 5;
                  }
                  ppVar14->substate = bVar5;
                  uVar9 = ppVar14->flags2;
                  ppVar14->flags2 = uVar9 | 0x40000000;
                  if ((uVar9 & 0x80) != 0) {
                    ppVar14->turn_to_x = uVar7;
                  }
                  ppVar14->heading = uVar7;
                  if ((ppVar14->flags2 & 0x8000) == 0) {
                    ppVar14->angle = uVar7;
                  }
                  else {
                    ppVar14->angle = uVar7 + 0x400 & 0x7ff;
                  }
                  release_route((T_object *)ppVar14);
                  uVar9 = ppVar14->flags2;
                  ppVar14->flags2 = uVar9 | 0x80;
                  ppVar14->flags2 = uVar9 | 0x1080;
                  ppVar14->turn_to_x = uVar7;
                }
                uVar7 = uVar7 + 0x400 & 0x7ff;
                if ((person->flags2 & 0x80) != 0) {
                  person->turn_to_x = uVar7;
                }
                person->heading = uVar7;
                if ((person->flags2 & 0x8000) == 0) {
                  person->angle = uVar7;
                }
                else {
                  person->angle = uVar7 + 0x400 & 0x7ff;
                }
                release_route((T_object *)person);
                uVar9 = person->flags2;
                person->flags2 = uVar9 | 0x80;
                person->flags2 = uVar9 | 0x1080;
                person->turn_to_x = uVar7;
              }
            }
            sVar13 = person->timer + -1;
            person->timer = sVar13;
            if (sVar13 < 1) {
              bVar5 = person->substate;
              ppVar14 = person;
              if (bVar5 == 2) {
LAB_00519718:
                uVar17 = 0xd;
              }
              else {
                if (bVar5 != 3) {
                  if (bVar5 != 4) goto LAB_005198e6;
                  goto LAB_00519718;
                }
                if (person->model == 3) {
                  ppVar14 = (T_person *)0x0;
                  if (((person->target != 0) &&
                      (ppVar2 = (T_person *)object_by_id[person->target], (ppVar2->flags2 & 1) == 0))
                     && (ppVar2->class != 0)) {
                    ppVar14 = ppVar2;
                  }
                  if (ppVar14 == (T_person *)0x0) goto LAB_005198e6;
                  if (ppVar14->model == 3) {
                    uVar17 = 0x27;
                    ppVar14 = person;
                  }
                  else {
                    play_sound(person,0x2b,0);
                    uVar17 = 0x32;
                  }
                }
                else {
                  uVar17 = 0xe;
                }
              }
              play_sound(ppVar14,uVar17,0);
LAB_005198e6:
              person->substate = 0;
LAB_005198ea:
              person->flags2 = person->flags2 | 0x40000000;
            }
            break;
          case 5:
            if ((person->flags2 & 0x40000000) != 0) {
              person->flags2 = person->flags2 & 0xbfffffff;
              person->timer = 4;
              person->speed = 0;
              set_person_animation(person,person_animation_rows[person->model + 0x51]);
              person->frame = 0;
              person->frame_time = 1;
            }
            sVar13 = person->timer + -1;
            person->timer = sVar13;
            if (sVar13 < 1) {
              person->substate = 7;
              goto LAB_005198ea;
            }
            break;
          case 6:
            if ((person->flags2 & 0x40000000) != 0) {
              person->flags2 = person->flags2 & 0xbfffffff;
              person->speed = 0;
              set_person_animation(person,person_animation_rows[person->model + 0x51]);
              person->frame = 0;
              person->frame_time = 1;
              if (person->model == 7) {
                person->timer = 7;
              }
              else {
                person->timer =
                     (draw_types[person->draw_type].step + 1) *
                     (ushort)animation_directions[(short)person->sprite].frame_count;
              }
            }
            sVar13 = person->timer + -1;
            person->timer = sVar13;
            if (sVar13 < 1) goto LAB_005198e6;
            break;
          case 7:
            if ((person->flags2 & 0x40000000) != 0) {
              person->flags2 = person->flags2 & 0xbfffffff;
              person->timer = 2;
              uVar9 = person->flags2;
              person->flags2 = uVar9 | 0x2000;
              person->flags2 = uVar9 | 0x82000;
              person->flags4 = person->flags4 | 0x2000;
              person->flags3 = person->flags3 | 0x8000000;
              uVar9 = game_state.random * 0x24a1 + 0x24df;
              game_state.random = uVar9 >> 0xd | uVar9 * 0x80000;
              frame_4b.local_34 = game_state.random;
              ground_velocity(&person->push_x,(T_position *)&person->x,game_state.random % 0x46 + 0x23
                              ,(int)(short)person->heading + 0x400U & 0x7ff);
            }
            if (person->timer < 1) {
              if ((person->flags2 & 0x80000) == 0) {
                frame_4b.local_49 = '\x01';
                goto LAB_005198e6;
              }
            }
            else {
              sVar13 = person->timer + -1;
              person->timer = sVar13;
              if (sVar13 == 0) {
                person->speed = 0;
                set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
              }
            }
          }
        }
        frame_4b.local_28 = frame_4b.local_28 + 1;
        PART(frame_4b.local_48,4,4) = PART(frame_4b.local_48,4,4) + 1;
      } while (PART(frame_4b.local_48,4,4) < frame_4b.local_40);
    }
    if (frame_4b.local_49 != '\0') {
      frame_4b.local_20.height = *(short *)&fight->field_0x41;
      frame_4b.local_20.x = (ushort)*(undefined4 *)&fight->field_0x3d;
      frame_4b.local_20.y = (ushort)((uint)*(undefined4 *)&fight->field_0x3d >> 0x10);
      frame_4b.local_20.x = (frame_4b.local_20.x & 0xfe00) + 0x100;
      frame_4b.local_20.y = (frame_4b.local_20.y & 0xfe00) + 0x100;
      move_object((T_object *)fight,&frame_4b.local_20);
    }
  }
  if (frame_4b.local_4a != '\0') {
    iVar10 = (int)fight->count;
    if (0 < iVar10) {
      puVar15 = fight->members;
      iVar12 = iVar10;
      do {
        poVar16 = (T_object *)0x0;
        if (((*puVar15 != 0) && (poVar3 = object_by_id[*puVar15], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar16 = poVar3;
        }
        if (poVar16 != (T_object *)0x0) {
          *(undefined2 *)&poVar16->field_0x9d = 0;
        }
        puVar15 = puVar15 + 1;
        iVar12 = iVar12 + -1;
        iVar10 = 0;
      } while (iVar12 != 0);
    }
    if ((byte)fight->winner != 0xffffffff) {
      add_tribe_statistic(CONCAT31((int3)((uint)iVar10 >> 8),fight->winner),0,1);
    }
    remove_object((T_object *)fight);
  }
  return;
}
