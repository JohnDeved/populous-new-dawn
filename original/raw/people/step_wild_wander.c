#include "../original.h"

// 004d60d0
/* State 8 of wild people: wander, stand, look for a tree or a shore, walk ashore for Convert Wild
    */

uint step_wild_wander(T_person *person)

{
  ushort *puVar1;
  short *psVar2;
  uint uVar3;
  byte bVar4;
  char cVar5;
  ushort uVar6;
  uint uVar7;
  uint uVar8;
  undefined2 extraout_var;
  uint extraout_EAX;
  undefined2 extraout_var_00;
  undefined2 extraout_var_01;
  undefined2 extraout_var_02;
  undefined2 uVar9;
  bool bVar10;
  uint local_4;

  bVar10 = true;
  uVar9 = (undefined2)(cosmetic_random * 9 >> 0x10);
  uVar7 = cosmetic_random * 0x24a1 + 0x24df;
  uVar8 = uVar7 >> 0xd;
  uVar7 = uVar8 | uVar7 * 0x80000;
  cosmetic_random = uVar7;
  if ((char)uVar8 == '\0') {
    uVar7 = play_sound(person,0x16,0);
    uVar9 = extraout_var_00;
  }
  uVar8 = uVar7 & 0xffffff00;
  if ((person->counter & 3) == 0) {
    if (person->tree_delay != 0) {
      person->tree_delay = person->tree_delay - 1;
    }
    if (person->water_delay != 0) {
      person->water_delay = person->water_delay - 1;
    }
  }
  if ((person->tree_delay == 0) || (person->water_delay == 0)) {
    uVar8 = CONCAT31((int3)(uVar7 >> 8),1);
  }
  if (((char)uVar8 != '\0') && ((person->counter & 0xf) == 0)) {
    if ((person->tree_delay == 0) &&
       ((uVar8 = find_tree_near((T_object *)person), uVar9 = extraout_var_01, uVar8 != 0 &&
        ((person->flags2 & 0x100000) == 0)))) {
      person->previous_state = person->state;
      empty_unit_function(person);
      bVar10 = false;
      person->state = 5;
      init_object_state((T_object *)person);
      puVar1 = (ushort *)(uVar8 + 0x24);
      uVar8 = CONCAT22(extraout_var,*puVar1);
      person->target = *puVar1;
      uVar9 = extraout_var_02;
    }
    if (!bVar10) goto switchD_004d621e_default;
    if (((person->water_delay == 0) &&
        (uVar8 = find_shore_near(&person->x,&local_4,CONCAT22(uVar9,person->heading),
                                 person_types[1].search_radius), (char)uVar8 != '\0')) &&
       ((person->flags2 & 0x100000) == 0)) {
      person->previous_state = person->state;
      empty_unit_function(person);
      bVar10 = false;
      person->state = 6;
      init_object_state((T_object *)person);
      uVar8 = set_direct_person_destination(person,&local_4);
    }
  }
  if (bVar10) {
    uVar8 = (uint)person->substate;
    switch(uVar8) {
    case 0:
      uVar8 = meet_someone_nearby(person);
      if (uVar8 == 0) {
        uVar8 = person->flags2;
        if ((uVar8 & 0x40000000) != 0) {
          person->flags2 = uVar8 & 0xbfffffff;
          uVar8 = game_state.random * 0x24a1 + 0x24df;
          uVar7 = uVar8 >> 0xd;
          game_state.random = uVar7 | uVar8 * 0x80000;
          person->timer = ((ushort)uVar7 & 0x1f) + 0x20;
          draw_walk_speed(person);
          set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
          uVar8 = game_state.random * 0x24a1 + 0x24df;
          uVar3 = uVar8 >> 0xd;
          uVar8 = uVar8 * 0x80000;
          game_state.random = uVar3 | uVar8;
          release_route((T_object *)person);
          uVar7 = person->flags2;
          person->flags2 = uVar7 | 0x80;
          person->flags2 = uVar7 | 0x1080;
          uVar3 = uVar3 & 0xffff07ff;
          uVar8 = uVar3 | uVar8;
          person->turn_x = (ushort)uVar3;
        }
        psVar2 = &person->timer;
        *psVar2 = *psVar2 + -1;
        if (*psVar2 < 0) {
          person->substate = 1;
          person->flags2 = person->flags2 | 0x40000000;
          return uVar8 & 0xffffff00;
        }
      }
      break;
    case 1:
      uVar8 = meet_someone_nearby(person);
      if (uVar8 == 0) {
        uVar8 = person->flags2;
        if ((uVar8 & 0x40000000) != 0) {
          person->flags2 = uVar8 & 0xbfffffff;
          uVar8 = game_state.random * 0x24a1 + 0x24df;
          uVar7 = uVar8 >> 0xd;
          game_state.random = uVar7 | uVar8 * 0x80000;
          person->speed = 0;
          person->timer = ((ushort)uVar7 & 0x3f) + 0x40;
          uVar8 = set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
        }
        if ((person->counter & 0x1f) == 0) {
          uVar8 = game_state.random * 0x24a1 + 0x24df;
          uVar3 = uVar8 >> 0xd;
          uVar8 = uVar8 * 0x80000;
          game_state.random = uVar3 | uVar8;
          release_route((T_object *)person);
          uVar7 = person->flags2;
          person->flags2 = uVar7 | 0x80;
          person->flags2 = uVar7 | 0x1080;
          uVar3 = uVar3 & 0xffff07ff;
          uVar8 = uVar3 | uVar8;
          person->turn_x = (ushort)uVar3;
        }
        psVar2 = &person->timer;
        *psVar2 = *psVar2 + -1;
        if (*psVar2 < 0) {
          person->substate = 0;
          person->flags2 = person->flags2 | 0x40000000;
          return uVar8 & 0xffffff00;
        }
      }
      break;
    case 2:
      uVar8 = person->flags2;
      if ((uVar8 & 0x40000000) != 0) {
        person->timer = 0x20;
        person->flags2 = uVar8 & 0xbfffffff;
        draw_walk_speed(person);
        set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
        bVar4 = person_types[person->model].tree_delay >> 1;
        uVar7 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar7 >> 0xd | uVar7 * 0x80000;
        person->tree_delay = bVar4 + (char)(game_state.random % (uint)bVar4);
        bVar4 = person_types[person->model].water_delay >> 1;
        uVar7 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar7 >> 0xd | uVar7 * 0x80000;
        uVar8 = game_state.random / bVar4;
        person->water_delay = bVar4 + (char)(game_state.random % (uint)bVar4);
      }
      psVar2 = &person->timer;
      *psVar2 = *psVar2 + -1;
      if (*psVar2 < 0) {
        person->substate = 1;
        person->flags2 = person->flags2 | 0x40000000;
        return uVar8 & 0xffffff00;
      }
      break;
    case 3:
      uVar8 = person->flags2;
      bVar10 = (uVar8 & 0x40000000) != 0;
      if (bVar10) {
        uVar8 = uVar8 & 0xbfffffff;
        person->timer = 0x40;
        person->flags2 = uVar8;
      }
      person->tree_delay = 0x10;
      person->water_delay = 0x10;
      if ((person->counter & 3) == 0 || bVar10) {
        cVar5 = standing_collision(&person->x,'\0');
        if (cVar5 == '\x04') {
          person->timer = 0x40;
          uVar6 = coast_heading(&person->x,0);
          release_route((T_object *)person);
          person->turn_x = uVar6;
          person->heading = uVar6;
          uVar7 = person->flags2;
          person->flags2 = uVar7 | 0x80;
          person->flags2 = uVar7 | 0x1080;
          if ((uVar7 & 0x8000) != 0) {
            uVar6 = uVar6 + 0x400 & 0x7ff;
          }
          person->angle = uVar6;
          draw_walk_speed(person);
          uVar8 = set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
        }
        else {
          person->speed = 0;
          uVar6 = (person->cargo == 0) - 1 & 4;
          if (((person->flags2 & 0x80000) != 0) && (uVar6 = 0xc, (person->flags4 & 0x400) == 0)) {
            uVar6 = 2;
            person->flags2 = person->flags2 & 0xffff7fff;
          }
          set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar6 * 9])
          ;
          uVar8 = extraout_EAX;
        }
      }
      psVar2 = &person->timer;
      *psVar2 = *psVar2 + -1;
      if (*psVar2 < 0) {
        person->substate = 0;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
  }
switchD_004d621e_default:
  return uVar8 & 0xffffff00;
}
