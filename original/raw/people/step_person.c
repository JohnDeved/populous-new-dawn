#include "../original.h"

// 004d32b0
/* Per-turn person visit (large switch over states) */

void step_person(T_person *person)

{
  short *psVar1;
  byte *pbVar2;
  T_object *poVar3;
  bool bVar4;
  char cVar5;
  byte bVar6;
  byte bVar7;
  ushort uVar8;
  short sVar9;
  undefined4 uVar10;
  uint uVar11;
  T_object *poVar12;
  undefined2 extraout_var;
  int iVar13;
  uint uVar14;
  struct __attribute__((packed)) { undefined4 local_8; undefined2 local_4; char tail[2]; } frame_8;

  prepare_person_turn(person);
  step_attack_reservation((T_object *)person);
  mark_person_airborne((T_object *)person);
  step_physics(person);
  if (person->vehicle != 0) {
    uVar11 = person->flags2;
    person->flags2 = uVar11 & 0xffffdfff;
    person->flags2 = uVar11 & 0xfff7dfff;
  }
  if ((person->flags3 & 0x10000) != 0) {
    poVar12 = (T_object *)0x0;
    if (((person->target != 0) && (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)
        ) && (poVar3->class != 0)) {
      poVar12 = poVar3;
    }
    if (poVar12 == (T_object *)0x0) {
      person->target = 0;
      person->flags3 = person->flags3 & 0xfffeffff;
    }
  }
  call_resting_people(person,1);
  bVar7 = person->model;
  if ((bVar7 == 5) && (bVar6 = person->disguise, (bVar6 & 0x3f) != 0)) {
    iVar13 = (bVar6 & 0xffffff3f) - 1;
    if (iVar13 < 0) {
      iVar13 = 0;
    }
    person->disguise = bVar6 & 0xc0 | (byte)iVar13;
  }
  iVar13 = person->state - 1;
  switch(iVar13) {
  case 0:
    bVar6 = 0;
    sVar9 = person->timer + -1;
    person->timer = sVar9;
    if ((sVar9 < 1) || ((person->flags2 & 0x2004) != 0)) {
      if (((byte)game_state.game_flags & 2) == 0) {
        bVar6 = person_types[bVar7].default_state;
      }
      else if (bVar7 == 7) {
        bVar6 = 0x27;
      }
      else {
        bVar6 = person_types[bVar7].default_state;
      }
    }
    break;
  case 1:
    bVar6 = step_drowning_person(person);
    break;
  case 2:
    bVar6 = step_dying_person(person);
    break;
  case 3:
    psVar1 = &person->timer;
    *psVar1 = *psVar1 + -1;
    if (*psVar1 < 0) {
      start_random_walk(person);
    }
    goto sw_004d337f_caseD_13;
  case 4:
    bVar6 = step_wild_walk_to_tree(person);
    break;
  case 5:
    bVar6 = 0;
    iVar13 = meet_someone_nearby(person);
    if (iVar13 == 0) {
      sVar9 = person->timer + -1;
      person->timer = sVar9;
      if (sVar9 < 1) {
        bVar6 = default_person_state((T_object *)person);
      }
      else {
        iVar13 = cell_at_point(&person->goal_x);
        if ((terrain_categories[*(byte *)(iVar13 + 0xc) & 0xf].kind & 0x3c) == 0) {
          bVar6 = default_person_state((T_object *)person);
        }
        else {
          cVar5 = points_within_box(&person->x,0x38,&person->goal_x,2);
          if (cVar5 != '\0') {
            bVar6 = 0x10;
            reset_water_delay(person);
          }
        }
      }
    }
    break;
  case 6:
    bVar6 = 0;
    sVar9 = person->timer + -1;
    person->timer = sVar9;
    if (sVar9 < 1) {
      bVar6 = default_person_state((T_object *)person);
    }
    else if ((person->counter & 3) == 0) {
      set_planned_person_destination(person,&DAT_008928ef);
    }
    break;
  case 7:
    bVar6 = step_wild_wander(person);
    break;
  case 8:
    bVar6 = step_follow_target(person);
    break;
  case 9:
    bVar6 = step_person_orders(person);
    break;
  case 10:
    bVar6 = 0;
    step_paused_animation(person);
    if ((person->flags2 & 0x2000) != 0) {
      if (((byte)game_state.game_flags & 2) == 0) {
        bVar6 = person_types[person->model].default_state;
      }
      else if (person->model == 7) {
        bVar6 = 0x27;
      }
      else {
        bVar6 = person_types[person->model].default_state;
      }
    }
    break;
  case 0xb:
    bVar6 = 0;
    step_paused_animation(person);
    if ((person->flags2 & 0x2000) != 0) {
      bVar6 = default_person_state((T_object *)person);
    }
    break;
  case 0xc:
    psVar1 = &person->timer;
    *psVar1 = *psVar1 + -1;
    if (*psVar1 < 0) {
      start_random_walk(person);
    }
    if ((person->counter & 7) == 0) {
      frame_8.local_8 = CONCAT31(((B3 *)((uint8_t *)&(frame_8.local_8) + 1))->v,(char)(person->x >> 8)) & 0xfffffffe;
      frame_8.local_8 = CONCAT22(PART(frame_8.local_8,2,2),CONCAT11((char)(person->y >> 8),(undefined1)frame_8.local_8)) &
                0xfffffeff;
      uVar10 = anchor_to_cell(&person->anchor_x);
      iVar13 = half_cell_distance_squared(frame_8.local_8,uVar10);
      if (9 < iVar13) {
        set_planned_person_destination(person,&person->anchor_x);
      }
    }
    goto sw_004d337f_caseD_13;
  case 0xd:
    step_paused_animation(person);
    if (((person->counter & 0xf) == 0) || (((byte)session_flags & 8) != 0)) {
      face_tribe_camera(person);
    }
    goto sw_004d337f_caseD_13;
  case 0xe:
    bVar6 = step_wild_chop(person);
    break;
  case 0xf:
    bVar6 = step_wild_at_shore(person);
    break;
  case 0x10:
    bVar6 = 0;
    if ((person->animation_turns == 0) &&
       (cVar5 = positions_share_cell(&person->x,&person->goal_x), cVar5 != '\0')) {
      bVar6 = 0x13;
    }
    if (((person->flags2 & 0x2004) != 0) ||
       (((person->counter & 0xf) == 0 && ((person->flags2 & 0x800) != 0)))) {
      PART(frame_8.local_8,0,2) = person->anchor_x;
      PART(frame_8.local_8,2,2) = person->anchor_y;
      frame_8.local_4 = 0;
      cVar5 = standing_collision((ushort *)&frame_8.local_8,'\0');
      if (cVar5 != '\0') {
        person->flags2 = person->flags2 | 0x10;
      }
    }
    break;
  case 0x11:
    bVar6 = 0;
    cVar5 = points_within_box(&person->x,0x38,&person->goal_x,0x200);
    if (cVar5 != '\0') {
      bVar6 = person->previous_state;
    }
    break;
  case 0x12:
    bVar6 = step_resting_person(person);
    break;
  default:
    goto sw_004d337f_caseD_13;
  case 0x14:
    if ((person->timer != 0) && (sVar9 = person->timer + -1, person->timer = sVar9, sVar9 < 1)) {
      *(byte *)&person->render_flags = (byte)person->render_flags | 2;
    }
    if ((game_state.tribes[person->tribe].player_type == 1) &&
       (uVar8 = person->order_cell + 1, person->order_cell = uVar8,
       (int)((person->id & 0xff) + 0x400) <= (int)(short)uVar8)) {
      person->order_cell = 0;
      join_first_building_plan((T_object *)person);
    }
    goto sw_004d337f_caseD_13;
  case 0x15:
    sVar9 = person->timer + -1;
    person->timer = sVar9;
    if (sVar9 < 1) {
      clear_horizontal_velocity(&person->push_x);
      clear_downward_velocity(&person->push_x);
      person->speed = 0;
      set_idle_pose(person);
      set_direct_person_destination(person,(uint *)&person->x);
      if (person->animation_mode != 0) {
        PART(frame_8.local_8,0,2) = person->x;
        PART(frame_8.local_8,2,2) = person->y;
        move_point_out_of_building(person,&frame_8.local_8);
        set_person_anchor(person,(ushort *)&frame_8.local_8);
        turn_to_heading(person,CONCAT22(extraout_var,person->heading));
      }
      reset_to_default_state(person);
    }
    goto sw_004d337f_caseD_13;
  case 0x16:
    bVar6 = step_conversion_victim(person);
    break;
  case 0x17:
    bVar6 = step_tornado_person(person);
    break;
  case 0x18:
    bVar6 = state_after_fight(person);
    break;
  case 0x19:
    bVar6 = 0;
    if ((person->flags4 & 0x10) == 0) {
      play_sound(person,0x51,0);
    }
    psVar1 = &person->timer;
    *psVar1 = *psVar1 + -1;
    if (*psVar1 < 0) {
      bVar6 = default_person_state((T_object *)person);
      PART(frame_8.local_8,0,2) = person->x;
      PART(frame_8.local_8,2,2) = person->y;
      move_point_out_of_building(person,&frame_8.local_8);
      set_person_anchor(person,(ushort *)&frame_8.local_8);
    }
    break;
  case 0x1a:
    face_tribe_camera(person);
    person->flags2 = person->flags2 & 0xffefffff;
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 3;
    init_object_state((T_object *)person);
    person->flags2 = person->flags2 & 0xfffffffd;
    goto sw_004d337f_caseD_13;
  case 0x1b:
    bVar6 = step_angel(person);
    break;
  case 0x1c:
    bVar6 = state_after_fight(person);
    break;
  case 0x1d:
    bVar6 = 0;
    if (person->vehicle == 0) {
      bVar6 = default_person_state((T_object *)person);
    }
    break;
  case 0x1e:
    bVar6 = step_burning_panic(person);
    break;
  case 0x1f:
    bVar6 = step_wild_converting(person);
    break;
  case 0x20:
    bVar6 = step_route_recovery(person);
    break;
  case 0x21:
    bVar6 = 0;
    iVar13 = live_object(CONCAT22((short)((uint)iVar13 >> 0x10),person->target));
    if (iVar13 == 0) {
      bVar6 = default_person_state((T_object *)person);
    }
    else {
      uVar8 = direction_between(&person->x,iVar13 + 0x3d);
      release_route((T_object *)person);
      uVar11 = person->flags2;
      person->flags2 = uVar11 | 0x80;
      person->flags2 = uVar11 | 0x1080;
      person->turn_to_x = uVar8;
      sVar9 = person->timer + -1;
      person->timer = sVar9;
      if ((sVar9 < 1) || ((uVar11 & 0x2004) != 0)) {
        bVar6 = default_person_state((T_object *)person);
      }
    }
    break;
  case 0x22:
    bVar6 = 0;
    sVar9 = person->timer + -1;
    person->timer = sVar9;
    if (sVar9 < 1) {
      if (((byte)game_state.game_flags & 2) == 0) {
        bVar6 = person_types[bVar7].default_state;
      }
      else if (bVar7 == 7) {
        bVar6 = 0x27;
      }
      else {
        bVar6 = person_types[bVar7].default_state;
      }
    }
    break;
  case 0x23:
    bVar6 = step_return_fire(person);
    break;
  case 0x24:
    bVar6 = step_drop_from_sky(person);
    break;
  case 0x25:
    bVar6 = step_walk_and_cast(person);
    break;
  case 0x26:
    bVar6 = step_special_battle_person(person);
    break;
  case 0x27:
    bVar6 = step_seized_by_angel(person);
    break;
  case 0x28:
    bVar6 = step_celebration(person);
    break;
  case 0x29:
    bVar6 = step_imprisoned_shaman(person);
    break;
  case 0x2a:
    bVar6 = step_person_scatter(person);
    break;
  case 0x2b:
    bVar6 = person->substate + 1;
    person->substate = bVar6;
    if (1 < bVar6) {
      if (bVar6 == 2) {
        set_person_animation(person,person_animation_rows[bVar7 + 0xf3]);
      }
      else if (bVar6 == 0x12) {
        person->flags2 = person->flags2 & 0xffefffff;
        person->previous_state = person->state;
        empty_unit_function(person);
        person->state = 3;
        init_object_state((T_object *)person);
      }
    }
sw_004d337f_caseD_13:
    bVar6 = 0;
  }
  if (person->march_cooldown != 0) {
    person->march_cooldown = person->march_cooldown - 1;
  }
  if (person->class != 0) {
    if ((bVar6 != 0) && ((person->flags2 & 0x100000) == 0)) {
      person->previous_state = person->state;
      empty_unit_function(person);
      person->state = bVar6;
      init_object_state((T_object *)person);
    }
    if ((person_state_types[person->state].flags & 1) == 0) {
      update_person_health(person);
    }
    if (person->tribe != -1) {
      automatic_combat_scanner(person);
      find_idle_work(person);
      reveal_spies_in_cell((T_object *)person);
      check_tower_sight(person);
      if ((((byte)game_state.game_flags & 2) != 0) && (game_state.armageddon != (T_object *)0x0)) {
        kill_person_outside_arena(game_state.armageddon,(T_object *)person);
      }
      if (person->burn_trail != 0) {
        step_person_fire_trail(person);
      }
      if ((person->flags4 & 0x4000) != 0) {
        step_hypnotise_timer((T_building *)person);
      }
      uVar11 = person->flags4 & 0x1000;
      if ((uVar11 != 0) && (bVar7 = person->invisible_time, bVar7 != 0)) {
        if (person->tribe == player_tribe) {
          bVar4 = false;
          uVar14 = 0xff;
          if (bVar7 < 0x18) {
            bVar4 = true;
            uVar14 = 4;
            if (bVar7 < 0xe) {
              uVar14 = 2;
            }
            if (bVar7 < 6) {
              uVar14 = 1;
            }
          }
          if (bVar4) {
            if ((game_state.order_turn & uVar14) == 0) {
              person->render_flags = person->render_flags & 0xbfff;
            }
            else {
              pbVar2 = (byte *)((int)&person->render_flags + 1);
              *pbVar2 = *pbVar2 | 0x40;
            }
          }
        }
        if ((((person->counter & 7) == 0) &&
            (person->invisible_time = bVar7 - 1, (byte)(bVar7 - 1) == 0)) && (uVar11 != 0)) {
          play_sound(person,0x35,0);
          person->flags4 = person->flags4 & 0xffffefff;
          if ((game_state.tribes[player_tribe].flags & 8) == 0) {
            if (person->tribe == player_tribe) {
              person->render_flags = person->render_flags & 0xbfff;
            }
            else {
              person->render_flags = person->render_flags & 0xffef;
            }
          }
          else {
            person->render_flags = person->render_flags & 0xbfff;
          }
        }
      }
      if (((person->shield_time != 0) && ((person->counter & 7) == 0)) &&
         (bVar7 = person->shield_time - 1, person->shield_time = bVar7, bVar7 == 0)) {
        person->flags3 = person->flags3 & 0xffff7fff;
      }
      if (((person->bloodlust_time != 0) && ((person->counter & 7) == 0)) &&
         (bVar7 = person->bloodlust_time - 1, person->bloodlust_time = bVar7, bVar7 == 0)) {
        person->flags3 = person->flags3 & 0xfff7ffff;
      }
      if ((((game_state.tribes[person->tribe].flags2 & 2) != 0) &&
          ((person->flags2 & 0x800000) != 0)) && ((person->flags3 & 0x1000000) != 0)) {
        delete_object(person);
      }
    }
  }
  uVar11 = person->flags2;
  person->flags2 = uVar11 & 0xfffffffb;
  person->flags2 = uVar11 & 0xffffdffb;
  if ((person->flags4 & 0x400) == 0) {
    person->render_flags = person->render_flags & 0x7fff;
    return;
  }
  pbVar2 = (byte *)((int)&person->render_flags + 1);
  *pbVar2 = *pbVar2 | 0x80;
  return;
}
