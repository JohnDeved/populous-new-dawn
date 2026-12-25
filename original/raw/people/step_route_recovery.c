#include "../original.h"

// 004d9650
/* Wait and retry a blocked route */

byte step_route_recovery(T_person *person)

{
  byte bVar1;
  short sVar2;
  int iVar3;
  T_object *poVar4;
  uint uVar5;
  uint3 uVar8;
  uint extraout_EAX;
  undefined4 uVar6;
  uint extraout_EAX_00;
  uint uVar7;
  uint extraout_EAX_01;
  bool bVar9;
  struct __attribute__((packed)) { undefined1 local_8; undefined1 local_7; } frame_8;
  struct __attribute__((packed)) { undefined1 local_4; undefined1 local_3; } frame_4;

  bVar9 = false;
  if ((person->counter & 7) == 0) {
    if ((game_state.tribes[person->tribe].flags2 & 0x40) == 0) {
      iVar3 = (-(uint)(game_state.tribes[person->tribe].player_type == 2) & 0xfffffe00) + 0x360;
    }
    else {
      iVar3 = 0x20;
    }
    if (person->timer < iVar3) {
      person->timer = person->timer + 7;
    }
    else if ((PART(load_level_flags,3,1) & 4) == 0) {
      person->life = person->life + -0x38;
    }
  }
  uVar7 = (uint)person->substate;
  switch(uVar7) {
  case 0:
    bVar1 = person->physics;
    if ((movement_types[bVar1].field_0x18 & 8) == 0) {
      iVar3 = (uint)*(byte *)((int)&person->x + 1) + (uint)*(byte *)((int)&person->y + 1) * 0x100;
      bVar9 = (*(byte *)(game_state.walk_map_pointer + (iVar3 >> 3)) & '\x01' << ((byte)iVar3 & 7))
              == 0;
    }
    else {
      iVar3 = terrain_triangle_height_range(&person->x);
      bVar9 = *(short *)&movement_types[bVar1].field_0x10 < iVar3;
    }
    if (bVar9) {
      if (((byte)game_state.game_flags & 2) == 0) {
        bVar1 = person->model;
      }
      else {
        bVar1 = person->model;
        if (bVar1 == 7) {
          bVar1 = 0x27;
          goto LAB_004d980a;
        }
      }
      bVar1 = person_types[bVar1].default_state;
LAB_004d980a:
      person->state = bVar1;
      person->flags2 = person->flags2 | 0x100000;
      init_object_state((T_object *)person);
      uVar7 = person->flags2;
      uVar5 = uVar7 & 0xffefffff;
      person->flags2 = uVar5;
      person->flags2 = uVar5 | 0x80000;
      return uVar7 & 0xffefff00 | 0x80000;
    }
    poVar4 = building_at_person((T_object *)person,'\0');
    if (poVar4 == (T_object *)0x0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return 0;
    }
    if (((byte)game_state.game_flags & 2) == 0) {
      bVar1 = person->model;
    }
    else {
      bVar1 = person->model;
      if (bVar1 == 7) {
        bVar1 = 0x27;
        goto LAB_004d979b;
      }
    }
    bVar1 = person_types[bVar1].default_state;
LAB_004d979b:
    person->state = bVar1;
    person->flags2 = person->flags2 | 0x100000;
    init_object_state((T_object *)person);
    uVar7 = person->flags2;
    person->motion_timer = 0;
    uVar5 = uVar7 & 0xffefffff;
    person->flags2 = uVar5;
    person->flags2 = uVar5 | 0x800;
    person->flags2 = uVar5 | 0x20000800;
    return uVar7 & 0xffefff00 | 0x20000800;
  case 1:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->order_phase = 0;
      person->animation_mode = 4;
      uVar7 = uVar7 & 0xbfffffff;
      person->flags2 = uVar7;
    }
    uVar8 = (uint3)(uVar7 >> 8);
    if ('\0' < (char)person->order_phase) {
      person->order_phase = person->order_phase - 1;
      return (uint)uVar8 << 8;
    }
    bVar1 = person->animation_mode - 1;
    person->animation_mode = bVar1;
    if (bVar1 == 0) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      return (uint)uVar8 << 8;
    }
    person->order_phase = 8;
    frame_4.local_4 = (undefined1)(person->x >> 8);
    frame_4.local_3 = (undefined1)(person->y >> 8);
    frame_8.local_8 = (undefined1)(person->goal_x >> 8);
    frame_8.local_7 = (undefined1)(person->goal_y >> 8);
    uVar7 = build_corrected_route(person,(uint *)&frame_4.local_4,(uint *)&frame_8.local_8,(uint)bVar1);
    person->flags2 = person->flags2 & 0x7fffffff;
    sVar2 = (short)uVar7;
    if (sVar2 == 0) goto switchD_004d96d4_default;
    release_route((T_object *)person);
    clear_failed_route((int)sVar2);
    attach_reserved_route((T_object *)person,sVar2);
    if (((byte)game_state.game_flags & 2) == 0) {
      bVar1 = person->model;
    }
    else {
      bVar1 = person->model;
      if (bVar1 == 7) {
        bVar1 = 0x27;
        goto LAB_004d991a;
      }
    }
    bVar1 = person_types[bVar1].default_state;
LAB_004d991a:
    person->state = bVar1;
    init_object_state((T_object *)person);
    return extraout_EAX & 0xffffff00;
  case 2:
    uVar7 = person->flags2;
    if ((uVar7 & 0x40000000) != 0) {
      person->order_phase = 0;
      person->animation_mode = 1;
      person->flags2 = uVar7 & 0xbfffffff;
      uVar5 = uVar7 & 0x80;
      uVar7 = uVar7 & 0xbfffffff;
      if ((uVar5 != 0) ||
         (uVar7 = person->tribe * 0xb, (game_state.tribes[person->tribe].flags & 0x20) == 0)) {
        bVar9 = true;
      }
    }
    if (bVar9) {
LAB_004d9a73:
      bVar9 = true;
    }
    else {
      bVar1 = person->order_phase - 1;
      uVar7 = CONCAT31((int3)(uVar7 >> 8),bVar1);
      person->order_phase = bVar1;
      bVar9 = false;
      if ((char)bVar1 < '\x01') {
        frame_4.local_4 = (undefined1)(person->x >> 8);
        frame_4.local_3 = (undefined1)(person->y >> 8);
        frame_8.local_8 = (undefined1)(person->goal_x >> 8);
        frame_8.local_7 = (undefined1)(person->goal_y >> 8);
        uVar6 = build_corrected_route
                          (person,(uint *)&frame_4.local_4,(uint *)&frame_8.local_8,(uint)person->animation_mode);
        person->flags2 = person->flags2 & 0x7fffffff;
        sVar2 = (short)uVar6;
        if (sVar2 == 0) {
          person->order_phase = 8;
          bVar1 = person->animation_mode + 1;
          uVar7 = CONCAT31((int3)((uint)uVar6 >> 8),bVar1);
          person->animation_mode = bVar1;
          if (8 < bVar1) goto LAB_004d9a73;
        }
        else {
          release_route((T_object *)person);
          clear_failed_route((int)sVar2);
          attach_reserved_route((T_object *)person,sVar2);
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar1 = person->model;
LAB_004d9a45:
            bVar1 = person_types[bVar1].default_state;
          }
          else {
            bVar1 = person->model;
            if (bVar1 != 7) goto LAB_004d9a45;
            bVar1 = 0x27;
          }
          person->state = bVar1;
          init_object_state((T_object *)person);
          uVar7 = extraout_EAX_00;
        }
      }
    }
    if (bVar9) {
      person->substate = 3;
      person->flags2 = person->flags2 | 0x40000000;
      return uVar7 & 0xffffff00;
    }
    goto switchD_004d96d4_default;
  case 3:
    break;
  default:
    goto switchD_004d96d4_default;
  }
  if ((person->counter & 0x7f) != 0) goto switchD_004d96d4_default;
  frame_4.local_4 = (undefined1)(person->x >> 8);
  frame_4.local_3 = (undefined1)(person->y >> 8);
  frame_8.local_8 = (undefined1)(person->goal_x >> 8);
  frame_8.local_7 = (undefined1)(person->goal_y >> 8);
  uVar7 = build_corrected_route(person,(uint *)&frame_4.local_4,(uint *)&frame_8.local_8,0);
  person->flags2 = person->flags2 & 0x7fffffff;
  sVar2 = (short)uVar7;
  if (sVar2 == 0) goto switchD_004d96d4_default;
  release_route((T_object *)person);
  clear_failed_route((int)sVar2);
  attach_reserved_route((T_object *)person,sVar2);
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar1 = person->model;
LAB_004d9b24:
    bVar1 = person_types[bVar1].default_state;
  }
  else {
    bVar1 = person->model;
    if (bVar1 != 7) goto LAB_004d9b24;
    bVar1 = 0x27;
  }
  person->state = bVar1;
  init_object_state((T_object *)person);
  uVar7 = extraout_EAX_01;
switchD_004d96d4_default:
  return uVar7 & 0xffffff00;
}
