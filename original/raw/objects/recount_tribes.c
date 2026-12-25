#include "../original.h"

// 004ecac0
/* Rebuild all object lists by kind and tribe, count people and buildings, add mana every 4th turn
    */

void recount_tribes(void)

{
  uint *puVar1;
  short *psVar2;
  char *pcVar3;
  sbyte sVar4;
  T_object *poVar5;
  T_person *person;
  T_person *ppVar6;
  int iVar7;
  uint uVar8;
  int iVar9;
  T_object *poVar10;
  int iVar11;
  byte *pbVar12;
  ushort *count_near;
  int *tribe_mana;
  T_tribe *tribe;
  T_object **ppoVar15;
  undefined4 *puVar16;
  ushort *count;
  T_position view;            // x and y of the camera
  int near_camera;
  int add_mana_now;
  int view_radius;
  uint models_aboard;
  int amount;
  int mana_of_tribe [4];

  add_mana_now = 0;
  if ((((byte)game_state.game_flags & 0x20) == 0) && ((mana_turn_mask & game_state.turn) == 0)) {
    add_mana_now = 1;
  }
  iVar7 = (int)player_tribe;
  if ((game_state.tribes[iVar7].flags & 0x80) != 0) {
    view_radius = 0x2400000;
    view.x = game_state.tribes[iVar7].camera_x;
    view.y = game_state.tribes[iVar7].camera_y;
  }
  ppoVar15 = creatures_by_model;
  for (iVar7 = 8; iVar7 != 0; iVar7 = iVar7 + -1) {
    *ppoVar15 = (T_object *)0x0;
    ppoVar15 = ppoVar15 + 1;
  }
  wild_people = (T_object *)0x0;
  fights = (T_object *)0x0;
  melee_encounters = (T_object *)0x0;
  mana_of_tribe[0] = 0;
  late_step_objects = (T_object *)0x0;
  mana_of_tribe[1] = 0;
  balloons = (T_object *)0x0;
  mana_of_tribe[2] = 0;
  boats = (T_object *)0x0;
  mana_of_tribe[3] = 0;
  triggers = (T_object *)0x0;
  stone_heads = (T_object *)0x0;
  swamps = (T_object *)0x0;
  wild_people_count = 0;
  _DAT_0089bc7a = 0;
  iVar11 = 4;
  boat_count = 0;
  balloon_count = 0;
  PTR_008922e8 = (T_object *)0x0;
  iVar7 = 0x89d1c8;
  do {
    *(undefined4 *)(iVar7 + 0x92d) = 0;
    *(undefined4 *)(iVar7 + 0x931) = 0;
    *(undefined4 *)(iVar7 + 0x91d) = 0;
    *(undefined4 *)(iVar7 + 0x9ed) = 0;
    *(undefined4 *)(iVar7 + 0x925) = 0;
    *(undefined4 *)(iVar7 + 0x929) = 0;
    *(undefined4 *)(iVar7 + 0x935) = 0;
    *(undefined4 *)(iVar7 + 0x939) = 0;
    *(undefined4 *)(iVar7 + 0x881) = 0;
    *(undefined4 *)(iVar7 + 0x889) = 0;
    *(undefined4 *)(iVar7 + 0x885) = 0;
    *(undefined4 *)(iVar7 + 0x88d) = 0;
    *(undefined4 *)(iVar7 + 0x891) = 0;
    *(undefined4 *)(iVar7 + 0x895) = 0;
    *(undefined4 *)(iVar7 + 0x899) = 0;
    *(undefined4 *)(iVar7 + 0x89d) = 0;
    *(uint *)(iVar7 + 0x93d) = *(uint *)(iVar7 + 0x93d) & 0xffffbfff;
    uVar8 = *(uint *)(iVar7 + 0x941);
    *(uint *)(iVar7 + 0x941) = uVar8 & 0xfffffeff;
    *(uint *)(iVar7 + 0x941) = uVar8 & 0xfffffcff;
    *(undefined4 *)(iVar7 + 0xa27) = 0;
    *(undefined4 *)(iVar7 + 0xa2b) = 0;
    *(undefined4 *)(iVar7 + 0xa2f) = 0;
    *(undefined4 *)(iVar7 + 0xa33) = 0;
    *(undefined2 *)(iVar7 + 0xa37) = 0;
    *(undefined4 *)(iVar7 + 0xa39) = 0;
    *(undefined4 *)(iVar7 + 0xa3d) = 0;
    *(undefined4 *)(iVar7 + 0xa41) = 0;
    *(undefined4 *)(iVar7 + 0xa45) = 0;
    *(undefined2 *)(iVar7 + 0xa49) = 0;
    puVar16 = (undefined4 *)(iVar7 + 0xa4b);
    for (iVar9 = 0x16; iVar9 != 0; iVar9 = iVar9 + -1) {
      *puVar16 = 0;
      puVar16 = puVar16 + 1;
    }
    *(undefined2 *)puVar16 = 0;
    puVar16 = (undefined4 *)(iVar7 + 0xaa5);
    for (iVar9 = 0x1b; iVar9 != 0; iVar9 = iVar9 + -1) {
      *puVar16 = 0;
      puVar16 = puVar16 + 1;
    }
    puVar16 = (undefined4 *)(iVar7 + 0xb11);
    for (iVar9 = 0x1b; iVar9 != 0; iVar9 = iVar9 + -1) {
      *puVar16 = 0;
      puVar16 = puVar16 + 1;
    }
    puVar16 = (undefined4 *)(iVar7 + 0xb7d);
    for (iVar9 = 10; iVar9 != 0; iVar9 = iVar9 + -1) {
      *puVar16 = 0;
      puVar16 = puVar16 + 1;
    }
    *(undefined4 *)(iVar7 + 0xba5) = 0;
    *(undefined4 *)(iVar7 + 0xba9) = 0;
    *(undefined2 *)(iVar7 + 0xbad) = 0;
    puVar16 = (undefined4 *)(iVar7 + 0xbaf);
    for (iVar9 = 10; iVar9 != 0; iVar9 = iVar9 + -1) {
      *puVar16 = 0;
      puVar16 = puVar16 + 1;
    }
    *(undefined4 *)(iVar7 + 0xbd7) = 0;
    *(undefined4 *)(iVar7 + 0xbdb) = 0;
    iVar11 = iVar11 + -1;
    *(undefined4 *)(iVar7 + 0xbdf) = 0;
    *(undefined4 *)(iVar7 + 0xbe3) = 0;
    *(undefined2 *)(iVar7 + 0xbe7) = 0;
    *(undefined4 *)(iVar7 + 0xbe9) = 0;
    *(undefined4 *)(iVar7 + 0xbed) = 0;
    *(undefined4 *)(iVar7 + 0xbf1) = 0;
    *(undefined4 *)(iVar7 + 0xbf5) = 0;
    *(undefined2 *)(iVar7 + 0xbf9) = 0;
    *(undefined4 *)(iVar7 + 0xbfb) = 0;
    *(undefined4 *)(iVar7 + 0xbff) = 0;
    *(undefined4 *)(iVar7 + 0xc03) = 0;
    *(undefined4 *)(iVar7 + 0xc07) = 0;
    *(undefined2 *)(iVar7 + 0xc0b) = 0;
    *(undefined4 *)(iVar7 + 0xc0d) = 0;
    *(undefined4 *)(iVar7 + 0xc11) = 0;
    *(undefined4 *)(iVar7 + 0xc15) = 0;
    *(undefined4 *)(iVar7 + 0xc19) = 0;
    *(undefined2 *)(iVar7 + 0xc1d) = 0;
    iVar7 = iVar7 + 0xc65;
    person = (T_person *)objects_active;
  } while (iVar11 != 0);
  for (; poVar10 = secondary_objects_active, person != (T_person *)0x0;
      person = (T_person *)person->next) {
    person->render_flags = person->render_flags & 0xfffe;
    ppVar6 = (T_person *)PTR_008922e8;
    if ((person->flags4 & 0x20000000) != 0) {
      switch(person->class) {
      case 1:
        if (person->model == 1) {
          person->next_in_list = wild_people;
          wild_people_count = wild_people_count + 1;
          wild_people = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          if (person->state == 0x20) {
            puVar1 = &game_state.tribes[(byte)person->reservation_next].wild_people_being_converted;
            *puVar1 = *puVar1 + 1;
            ppVar6 = (T_person *)PTR_008922e8;
          }
        }
        else if (person->model == 8) {
          count = game_state.tribes[person->tribe].people_by_model + 8;
          *count = *count + 1;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        else {
          iVar11 = (int)person->tribe;
          iVar7 = iVar11 * 0xc65;
          person->next_in_list = (T_object *)game_state.tribes[iVar11].people;
          game_state.tribes[iVar11].people = person;
          if (person->state == 0xe) {
            puVar1 = &game_state.tribes[iVar11].commanded_count;
            *puVar1 = *puVar1 + 1;
          }
          psVar2 = (short *)(iVar7 + 0x89dc13 + (uint)person->state * 2);
          *psVar2 = *psVar2 + 1;
          if ((person->assignment & 4) != 0) {
            puVar1 = &game_state.tribes[iVar11].flags;
            *puVar1 = *puVar1 | 0x4000;
          }
          if ((person->selection_flags & 0x80) != 0) {
            puVar1 = &game_state.tribes[iVar11].selected_count;
            *puVar1 = *puVar1 + 1;
          }
          if ((person->flags4 & 0x800) == 0) {
            uVar8 = game_state.tribes[iVar11].people_count + 1;
            game_state.tribes[iVar11].people_count = uVar8;
            if (199 < (int)uVar8) {
              show_hint(0x1000000,0x24f);
            }
            psVar2 = (short *)(iVar7 + 0x89dbef + (uint)person->model * 2);
            *psVar2 = *psVar2 + 1;
            if (add_mana_now != 0) {
              person_mana(person,&amount);
              mana_of_tribe[person->tribe] = mana_of_tribe[person->tribe] + amount;
            }
            if (person->model == 7) {
              game_state.tribes[iVar11].shaman = person;
            }
            ppVar6 = (T_person *)PTR_008922e8;
            if (person->tribe == player_tribe) {
              iVar9 = classify_follower_task(person);
              psVar2 = (short *)(iVar7 + 0x89dc6d + (iVar9 + (uint)person->model * 6) * 2);
              *psVar2 = *psVar2 + 1;
              if ((person->selection_flags & 0x80) != 0) {
                psVar2 = (short *)(iVar7 + 0x89dc6f + (uint)person->model * 0xc);
                *psVar2 = *psVar2 + 1;
              }
              ppVar6 = (T_person *)PTR_008922e8;
              if (((game_state.tribes[iVar11].flags & 0x80) != 0) &&
                 (iVar11 = calc_squared_distance_toroidal
                                     ((T_position *)&person->x,&view),
                 ppVar6 = (T_person *)PTR_008922e8, iVar11 < view_radius)) {
                psVar2 = (short *)(iVar7 + 0x89dcd9 + (iVar9 + (uint)person->model * 6) * 2);
                *psVar2 = *psVar2 + 1;
                psVar2 = (short *)(iVar7 + 0x89dc01 + (uint)person->model * 2);
                *psVar2 = *psVar2 + 1;
                ppVar6 = (T_person *)PTR_008922e8;
                if ((person->selection_flags & 0x80) != 0) {
                  psVar2 = (short *)(iVar7 + 0x89dcdb + (uint)person->model * 0xc);
                  *psVar2 = *psVar2 + 1;
                  ppVar6 = (T_person *)PTR_008922e8;
                }
              }
            }
          }
          else {
            puVar1 = &game_state.tribes[iVar11].ghost_count;
            *puVar1 = *puVar1 + 1;
            ppVar6 = (T_person *)PTR_008922e8;
          }
        }
        break;
      case 2:
        if (person->model == 0x12) {
          person->next_in_list = late_step_objects;
          late_step_objects = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        else {
          ppVar6 = person;
          if (person->model != 0x13) {
            iVar7 = (int)person->tribe;
            person->next_in_list = (T_object *)game_state.tribes[iVar7].buildings;
            game_state.tribes[iVar7].buildings = (T_building *)person;
            if (person->state == 2) {
              psVar2 = (short *)(iVar7 * 0xc65 + 0x89dd45 + (uint)person->model * 2);
              *psVar2 = *psVar2 + 1;
            }
            psVar2 = (short *)(iVar7 * 0xc65 + 0x89dd77 + (uint)person->model * 2);
            *psVar2 = *psVar2 + 1;
            puVar1 = &game_state.tribes[iVar7].building_count;
            *puVar1 = *puVar1 + 1;
            ppVar6 = (T_person *)PTR_008922e8;
          }
        }
        break;
      case 3:
        person->next_in_list = creatures_by_model[person->model];
        creatures_by_model[person->model] = (T_object *)person;
        ppVar6 = (T_person *)PTR_008922e8;
        break;
      case 4:
        uVar8 = (uint)(byte)person->saved_vehicle;
        psVar2 = (short *)(uVar8 * 0xc65 + 0x89dd6d + (uint)person->model * 2);
        *psVar2 = *psVar2 + 1;
        if ((person->model == 0) || (2 < person->model)) {
          balloon_count = balloon_count + 1;
          person->next_in_list = balloons;
          puVar1 = &game_state.tribes[uVar8].flags2;
          balloons = (T_object *)person;
          *puVar1 = *puVar1 | 0x200;
        }
        else {
          boat_count = boat_count + 1;
          person->next_in_list = boats;
          puVar1 = &game_state.tribes[uVar8].flags2;
          boats = (T_object *)person;
          *puVar1 = *puVar1 | 0x100;
        }
        ppVar6 = (T_person *)PTR_008922e8;
        if ((*(char *)((int)&person->fight + 1) != '\0') &&
           ((uint)(byte)person->saved_vehicle == (int)player_tribe)) {
          if ((unit_type_array_vehicle[person->model].flags & 1) == 0) {
            count = game_state.tribes[uVar8].boats_by_passenger;
            count_near = game_state.tribes[uVar8].boats_near_camera;
          }
          else {
            count = game_state.tribes[uVar8].balloons_by_passenger;
            count_near = game_state.tribes[uVar8].balloons_near_camera;
          }
          if (((game_state.tribes[uVar8].flags & 0x80) == 0) ||
             (iVar7 = calc_squared_distance_toroidal((T_position *)&person->x,&view),
             view_radius <= iVar7)) {
            near_camera = 0;
          }
          else {
            near_camera = 1;
          }
          models_aboard = 0;
          iVar7 = (int)unit_type_array_vehicle[person->model].seats;
          if (0 < iVar7) {
            pbVar12 = &person->selection_flags;
            do {
              poVar10 = (T_object *)0x0;
              if (((*(ushort *)pbVar12 != 0) &&
                  (poVar5 = object_by_id[*(ushort *)pbVar12], (poVar5->flags2 & 1) == 0)) &&
                 (poVar5->class != 0)) {
                poVar10 = poVar5;
              }
              if (poVar10 != (T_object *)0x0) {
                models_aboard = models_aboard | 1 << (poVar10->model & 0x1f);
              }
              pbVar12 = pbVar12 + 2;
              iVar7 = iVar7 + -1;
            } while (iVar7 != 0);
          }
          *count = *count + 1;
          if (near_camera != 0) {
            *count_near = *count_near + 1;
          }
          iVar7 = 1;
          do {
            count = count + 1;
            count_near = count_near + 1;
            if (((models_aboard & 1 << ((byte)iVar7 & 0x1f)) != 0) &&
               (*count = *count + 1, near_camera != 0)) {
              *count_near = *count_near + 1;
            }
            iVar7 = iVar7 + 1;
            ppVar6 = (T_person *)PTR_008922e8;
          } while (iVar7 < 9);
        }
        break;
      case 5:
        if (person->model == 9) {
          person->next_in_list = stone_heads;
          stone_heads = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        break;
      case 6:
        if (person->model == 6) {
          person->next_in_list = triggers;
          triggers = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        break;
      case 7:
        if (person->model == 0x12) {
          person->next_in_list = swamps;
          swamps = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        else if (person->model == 0x5a) {
          person->next_in_list = late_step_objects;
          late_step_objects = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        break;
      case 8:
        if (person->model == 6) {
          person->next_in_list = late_step_objects;
          late_step_objects = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        break;
      case 9:
        if (*(short *)((int)person->orders + 7) == 0) {
          sVar4 = person->tribe;
          person->next_in_list = (T_object *)game_state.tribes[sVar4].plans;
          game_state.tribes[sVar4].plans = (T_building_plan *)person;
          puVar1 = &game_state.tribes[sVar4].plan_count;
          *puVar1 = *puVar1 + 1;
          ppVar6 = (T_person *)PTR_008922e8;
        }
        break;
      case 10:
        switch(person->model) {
        case 1:
          person->next_in_list = game_state.tribes[person->tribe].formations;
          game_state.tribes[person->tribe].formations = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 2:
          person->next_in_list = game_state.tribes[person->tribe].beacons;
          game_state.tribes[person->tribe].beacons = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 4:
          if ((person->substate == 8) && (person->max_life != 0)) {
            _DAT_0089bc7a = _DAT_0089bc7a + 1;
          }
          break;
        case 6:
          person->next_in_list = game_state.tribes[person->tribe].formations_2;
          game_state.tribes[person->tribe].formations_2 = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 8:
          person->next_in_list = fights;
          fights = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 9:
          person->next_in_list = melee_encounters;
          melee_encounters = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 10:
          person->next_in_list = late_step_objects;
          late_step_objects = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
          break;
        case 0xc:
          if (person->substate < 4) {
            puVar1 = &game_state.tribes[person->tribe].converted_count;
            *puVar1 = *puVar1 + 1;
            ppVar6 = (T_person *)PTR_008922e8;
          }
          else if (person->substate == 4) {
            _DAT_0089bc7a = _DAT_0089bc7a + 1;
          }
          break;
        case 0xd:
          person->next_in_list = game_state.tribes[person->tribe].tower_beacons;
          game_state.tribes[person->tribe].tower_beacons = (T_object *)person;
          ppVar6 = (T_person *)PTR_008922e8;
        }
      }
    }
    PTR_008922e8 = (T_object *)ppVar6;
  }
  for (; poVar10 != (T_object *)0x0; poVar10 = poVar10->next) {
    poVar10->render_flags = poVar10->render_flags & 0xfffe;
    if (((poVar10->class == 10) && (poVar10->model == 0x10)) &&
       (*(short *)&poVar10->field_0x70 != 0)) {
      count = game_state.tribes[player_tribe].completed_buildings_by_model + 0x11;
      *count = *count + 1;
    }
  }
  if ((game_state.turn & 7) == 0) {
    pbVar12 = game_state.wild_people_by_area;
    for (iVar7 = 0x10; poVar10 = wild_people, iVar7 != 0; iVar7 = iVar7 + -1) {
      pbVar12[0] = 0;
      pbVar12[1] = 0;
      pbVar12[2] = 0;
      pbVar12[3] = 0;
      pbVar12 = pbVar12 + 4;
    }
    for (; poVar10 != (T_object *)0x0; poVar10 = poVar10->next_in_list) {
      pcVar3 = (char *)((short)(poVar10->y >> 10 & 0x38) + 0x8e03e4 +
                       (int)(short)(poVar10->x >> 0xd));
      *pcVar3 = *pcVar3 + '\x01';
    }
  }
  tribe = game_state.tribes;
  tribe_mana = mana_of_tribe;
  _DAT_0089c685 = wild_people_count;
  do {
    if (add_mana_now != 0) {
      iVar7 = computer_mana_adjust;
      if (tribe->player_type == 2) {
        iVar7 = human_mana_adjust;
      }
      iVar7 = (int)(*tribe_mana * iVar7 + (*tribe_mana * iVar7 >> 0x1f & 0xffU)) >> 8;
      add_mana(tribe,iVar7);
      tribe->mana_rate_previous = iVar7;
      tribe->mana_rate_estimated = 0;
    }
    puVar1 = &tribe->people_count;
    tribe_mana = tribe_mana + 1;
    tribe = tribe + 1;
    _DAT_0089c685 = _DAT_0089c685 + *puVar1;
  } while (tribe_mana < mana_of_tribe + 4);
  return;
}
