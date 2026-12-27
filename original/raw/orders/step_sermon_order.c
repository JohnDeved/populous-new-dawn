#include "../original.h"

// 0043a4d0
/* Orders 17, 31 and 32: walk to a free place, 8 turns of opening, preach 840 turns, collect
   listeners */

undefined1 step_sermon_order(T_person *person,int param_2)

{
  ushort uVar1;
  undefined4 uVar2;
  bool bVar3;
  bool bVar4;
  bool bVar5;
  byte bVar6;
  char cVar7;
  short sVar8;
  T_object *poVar9;
  uint uVar10;
  int iVar11;
  uint uVar12;
  ushort *puVar13;
  undefined1 local_26;
  char local_20;
  char cStack_1f;
  ushort local_1e;
  struct __attribute__((packed)) { undefined4 local_10; ushort local_c[2]; uint local_8; uint local_4; } frame_10;

  bVar3 = false;
  local_26 = 0;
  bVar5 = false;
  if (person->substate == 0) {
    person->substate = 5;
    if (person->order_state != 0x20) {
      person->substate = 1;
    }
    person->disguise = person->disguise & 0xfd;
    person->order_aux = 3;
    uVar12 = person->flags2;
    person->flags2 = uVar12 | 0x200000;
    if (((uVar12 & 0x800000) != 0) &&
       (poVar9 = building_at_person((T_object *)person,'\0'), poVar9 != (T_object *)0x0)) {
      uVar12 = person->flags4 & 0xfffefff8;
      person->flags4 = uVar12;
      person->flags4 = uVar12 | 2;
      person->order_aux = person->order_aux + 2;
      person->work_target = poVar9->id;
    }
  }
  switch(person->substate) {
  case 1:
    if ((person->counter & 1) == 0) {
      if (((((person->counter & 3) == 0) &&
           (uVar12 = (int)(short)person->goal_x - (int)(short)person->x,
           uVar10 = (int)uVar12 >> 0x1f, (int)((uVar12 ^ uVar10) - uVar10) < 0x538)) &&
          (uVar12 = (int)(short)person->goal_y - (int)(short)person->y, uVar10 = (int)uVar12 >> 0x1f
          , (int)((uVar12 ^ uVar10) - uVar10) < 0x538)) &&
         (cVar7 = sermon_place_free(person,&person->goal_x,0), cVar7 == '\0')) {
        bVar3 = true;
      }
      if (!bVar3) {
        uVar12 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar10 = (int)uVar12 >> 0x1f;
        if ((0xb < (int)((uVar12 ^ uVar10) - uVar10)) ||
           (uVar12 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar10 = (int)uVar12 >> 0x1f, bVar4 = true, 0xb < (int)((uVar12 ^ uVar10) - uVar10))) {
          bVar4 = false;
        }
        if (bVar4) {
          cVar7 = sermon_place_free(person,&person->goal_x,0);
          if (cVar7 == '\0') {
            bVar3 = true;
          }
          else {
            person->substate = 2;
            person->flags2 = person->flags2 | 0x40000000;
          }
        }
        if (!bVar3) goto switchD_0043a55d_default;
      }
      bVar3 = false;
      uVar2 = *(undefined4 *)(param_2 + 6);
      person->goal_x = (short)uVar2;
      person->goal_y = (short)((uint)uVar2 >> 0x10);
      bVar6 = start_cell_search('\x02',0,0,0x10);
      if (bVar6 != 0) {
        local_1e = CONCAT11((char)((ushort)*(undefined2 *)(param_2 + 8) >> 8),
                            (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8)) & 0xfefe;
        do {
          cVar7 = next_search_cell(bVar6,&frame_10.local_4,&frame_10.local_8);
          if (cVar7 == '\0') goto LAB_0043a6ed;
          local_20 = (char)local_1e;
          cStack_1f = (char)(local_1e >> 8);
          frame_10.local_10 = CONCAT22(((byte)((char)frame_10.local_8 * '\x02' + cStack_1f) + 1) * 0x100,
                              ((byte)((char)frame_10.local_4 * '\x02' + local_20) + 1) * 0x100);
          cVar7 = sermon_place_free(person,&frame_10.local_10,0);
        } while (cVar7 == '\0');
        bVar3 = true;
        person->goal_x = (undefined2)frame_10.local_10;
        person->goal_y = PART(frame_10.local_10,2,2);
LAB_0043a6ed:
        end_cell_search(bVar6);
      }
      if (bVar3) {
        set_planned_person_destination(person,&person->goal_x);
      }
    }
    goto switchD_0043a55d_default;
  case 2:
    bVar5 = true;
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      stop_person_movement(person);
      set_person_animation(person,0x5f);
      person->frame_time = 1;
      person->frame = 0;
      person->timer =
           (draw_types[person->draw_type].step + 1) *
           (ushort)animation_directions[(short)person->sprite].frame_count;
    }
    sVar8 = person->timer + -1;
    person->timer = sVar8;
    if (0 < sVar8) goto switchD_0043a55d_default;
    person->substate = 3;
    break;
  case 3:
    uVar12 = person->flags2;
    bVar5 = true;
    if (((uVar12 & 0x2004) != 0) || (person->speed != 0)) {
      person->animation_mode = 1;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      goto switchD_0043a55d_default;
    }
    if ((uVar12 & 0x40000000) != 0) {
      person->flags2 = uVar12 & 0xbfffffff;
      person->timer = 0;
      set_person_animation(person,0x61);
      person->disguise = person->disguise & 0xfe;
      person->frame_time = 1;
      person->frame = 0;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
    sVar8 = person->timer + 1;
    person->timer = sVar8;
    if (sVar8 < 0x348) {
      if ((person->disguise & 1) == 0) {
        if ((person->counter & 0xf) == 0) {
          uVar10 = cosmetic_random * 0x24a1 + 0x24df;
          uVar12 = uVar10 >> 0xd;
          cosmetic_random = uVar12 | uVar10 * 0x80000;
          if ((uVar12 & 3) < 2) {
            person->disguise = person->disguise | 1;
            set_person_animation(person,((uVar12 & 1) == 0) + 0x62);
            person->frame = 0;
            person->frame_time = 1;
            if ((person->assignment & 0x40) != 0) {
              if (person->tribe == player_tribe) {
                play_sound(person,0x33,0);
              }
              else {
                play_sound(person,0xbd,0);
              }
            }
          }
        }
      }
      else if ((person->frame_time == 0) &&
              ((int)(animation_directions[(short)person->sprite].frame_count - 1) <=
               (int)(uint)person->frame)) {
        person->disguise = person->disguise & 0xfe;
        set_person_animation(person,0x61);
      }
      if ((person->disguise & 2) == 0) {
        bVar6 = person->animation_mode;
        if (bVar6 == 0) {
          if ((person->counter & 0xf) == 0) {
            uVar10 = game_state.random * 0x24a1 + 0x24df;
            uVar12 = uVar10 >> 0xd;
            game_state.random = uVar12 | uVar10 * 0x80000;
            uVar12 = uVar12 & 3;
            if (uVar12 == 1) {
              person->animation_mode = 1;
              *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            }
            else if (uVar12 == 2) {
              person->animation_mode = 2;
              *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            }
          }
        }
        else if (bVar6 == 1) {
          if ((person->assignment & 0x10) != 0) {
            person->order_phase = 0x28;
            person->assignment = person->assignment & 0xffef;
          }
          bVar6 = person->order_phase - 1;
          person->order_phase = bVar6;
          if ((char)bVar6 < '\x01') {
            person->animation_mode = 0;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
          else if ((person->counter & 7) == 0) {
            uVar1 = person->heading;
            release_route((T_object *)person);
            person->turn_to_x = uVar1 + 0x18 & 0x7ff;
            uVar12 = person->flags2;
            person->flags2 = uVar12 | 0x80;
            person->flags2 = uVar12 | 0x1080;
          }
        }
        else if (bVar6 == 2) {
          uVar12 = game_state.random * 0x24a1 + 0x24df;
          uVar10 = uVar12 >> 0xd;
          game_state.random = uVar10 | uVar12 * 0x80000;
          release_route((T_object *)person);
          uVar12 = person->flags2;
          person->animation_mode = 0;
          person->flags2 = uVar12 | 0x80;
          person->flags2 = uVar12 | 0x1080;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          person->turn_to_x = (ushort)uVar10 & 0x7ff;
        }
      }
      goto switchD_0043a55d_default;
    }
    person->substate = 4;
    break;
  case 4:
    bVar3 = false;
    iVar11 = 0;
    uVar12 = (uint)person->order_cursor;
    puVar13 = person->orders + uVar12 + 1;
    do {
      uVar12 = uVar12 + 1;
      if (7 < (int)uVar12) break;
      if ((*puVar13 != 0) && ((game_state.orders[*puVar13].flags & 1) == 0)) {
        bVar3 = true;
        break;
      }
      iVar11 = iVar11 + 1;
      puVar13 = puVar13 + 1;
    } while (iVar11 < 8);
    if (bVar3) {
      local_26 = 1;
      person->assignment = person->assignment & 0xffbf;
      release_sermon_listeners((T_object *)person,(uint)person->order_aux);
    }
    else {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      stop_person_movement(person);
    }
    goto switchD_0043a55d_default;
  case 5:
    cVar7 = sermon_place_free(person,&person->x,1);
    if (cVar7 == '\0') {
      person->substate = 1;
    }
    else {
      bVar5 = true;
      stop_person_movement(person);
      person->substate = 2;
    }
    break;
  default:
    goto switchD_0043a55d_default;
  }
  person->flags2 = person->flags2 | 0x40000000;
switchD_0043a55d_default:
  if ((bVar5) && ((person->counter & 1) == 0)) {
    puVar13 = &person->assignment;
    iVar11 = collect_sermon_listeners(person,(uint)person->order_aux,(uint *)frame_10.local_c);
    if (iVar11 == 0) {
      *puVar13 = *puVar13 & 0xffbf;
    }
    else {
      *(byte *)puVar13 = (byte)*puVar13 | 0x40;
      lose_invisibility((T_object *)person);
      if ((person->disguise & 2) != 0) {
        release_route((T_object *)person);
        person->turn_to_x = frame_10.local_c[0];
        uVar12 = person->flags2;
        person->flags2 = uVar12 | 0x80;
        person->flags2 = uVar12 | 0x1080;
      }
    }
    if (((person->order_state == 0x20) && (0x20 < person->timer)) && ((*puVar13 & 0x40) == 0)) {
      local_26 = 1;
      release_sermon_listeners((T_object *)person,(uint)person->order_aux);
    }
  }
  return local_26;
}
